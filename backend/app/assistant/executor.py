"""Turns a validated plan into pandas calls. Knows nothing about the LLM."""
import json
import operator

import pandas as pd

from .plan import QueryPlan

COMPARE = {"gt": operator.gt, "gte": operator.ge, "lt": operator.lt, "lte": operator.le}
MATH = {"add": operator.add, "subtract": operator.sub, "multiply": operator.mul, "divide": operator.truediv}


class PlanError(ValueError):
    pass


def _columns(df, names):
    unknown = [n for n in names if n not in df.columns]
    if unknown:
        raise PlanError(f"Unknown column(s): {', '.join(unknown)}")


def _numeric(df, name):
    if not pd.api.types.is_numeric_dtype(df[name]):
        raise PlanError(f"Column '{name}' is not numeric.")


def _filter(df, f):
    _columns(df, [f.column])
    s = df[f.column]
    if f.op == "is_null":
        return df[s.isna()]
    if f.op == "not_null":
        return df[s.notna()]
    if f.value is None:
        raise PlanError(f"Filter '{f.op}' needs a value.")
    if f.op in COMPARE:
        _numeric(df, f.column)
        if not isinstance(f.value, (int, float)):
            raise PlanError(f"Filter '{f.op}' needs a number.")
        mask = COMPARE[f.op](s, f.value)
    else:
        values = f.value if isinstance(f.value, list) else [f.value]
        if pd.api.types.is_numeric_dtype(s):
            mask = s.isin(values)
        else:
            text = s.astype("string").str.lower()
            wanted = [str(v).lower() for v in values]
            if f.op == "contains":
                mask = text.str.contains(wanted[0], regex=False)
            else:
                mask = text.isin(wanted)
        if f.op == "ne":
            mask = ~mask & s.notna()
    return df[mask.fillna(False).astype(bool)]


def _records(frame):
    return json.loads(frame.round(3).to_json(orient="records"))


def execute(df: pd.DataFrame, plan: QueryPlan) -> dict:
    data = df  # every step below returns a new object, so the original is never changed
    for f in plan.filters:
        data = _filter(data, f)
    used = {f.column for f in plan.filters} | set(plan.group_by) | set(plan.correlate)
    used |= {a.column for a in plan.aggregations} | set(plan.select)
    _columns(df, used)
    meta = {"dataset_rows": len(df), "rows_after_filters": len(data),
            "missing_values": {c: int(data[c].isna().sum()) for c in used if data[c].isna().any()}}

    if plan.correlate:
        if len(plan.correlate) != 2 or plan.correlate[0] == plan.correlate[1]:
            raise PlanError("correlate needs two different columns.")
        for c in plan.correlate:
            _numeric(data, c)
        pair = data[plan.correlate].dropna().astype(float)
        meta["rows_used"] = len(pair)
        result = pd.DataFrame([{
            "pearson": pair.iloc[:, 0].corr(pair.iloc[:, 1]),
            "spearman": pair.iloc[:, 0].rank().corr(pair.iloc[:, 1].rank())}])
    elif plan.aggregations:
        spec = {}
        for a in plan.aggregations:
            if a.function not in ("count", "nunique"):
                _numeric(data, a.column)
            if a.alias in spec or a.alias in plan.group_by:
                raise PlanError(f"Duplicate result name '{a.alias}'.")
            spec[a.alias] = pd.NamedAgg(a.column, a.function)
        if plan.group_by:
            result = data.groupby(plan.group_by, observed=True).agg(**spec).reset_index()
        else:
            result = pd.DataFrame([{k: data[v.column].agg(v.aggfunc) for k, v in spec.items()}])
    else:
        if plan.group_by:
            raise PlanError("group_by needs at least one aggregation.")
        result = data[plan.select or [c for c in ("name", "platform", "global_sales") if c in data]]

    result = result.copy()
    for d in plan.derived:
        _columns(result, [d.left, d.right])
        _numeric(result, d.left)
        _numeric(result, d.right)
        if d.alias in result.columns:
            raise PlanError(f"Duplicate result name '{d.alias}'.")
        right = result[d.right].replace(0, float("nan")) if d.op == "divide" else result[d.right]
        result[d.alias] = MATH[d.op](result[d.left], right)

    if plan.sort_by:
        _columns(result, [plan.sort_by])
        result = result.sort_values(plan.sort_by, ascending=plan.ascending, na_position="last")
    meta["total_result_rows"] = len(result)
    result = result.head(plan.limit)

    chart = None
    if plan.chart:
        _columns(result, [plan.chart.x, *plan.chart.y])
        for c in plan.chart.y:
            _numeric(result, c)
        chart = {**plan.chart.model_dump(), "data": _records(result)}

    return {"columns": list(result.columns), "rows": _records(result),
            "row_count": len(result), "meta": meta, "chart": chart}
