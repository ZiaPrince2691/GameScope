"""Builds documentation from the real DataFrame, so it stays correct when the CSV changes."""
import pandas as pd

# (status, meaning). "verified" = known from the cleaning steps; "inferred" = read from the name.
DESCRIPTIONS = {
    "name": ("verified", "Title of the game."),
    "platform": ("verified", "Console or system of this record."),
    "year_of_release": ("verified", "Release year. Years after 2016 were set to missing."),
    "genre": ("inferred", "Category of the game."),
    "publisher": ("inferred", "Company that published the game. 'Unknown' if it was missing."),
    "na_sales": ("verified", "North America sales in millions of units."),
    "eu_sales": ("verified", "Europe sales in millions of units."),
    "jp_sales": ("verified", "Japan sales in millions of units."),
    "other_sales": ("verified", "Sales in other regions in millions of units."),
    "global_sales": ("verified", "Worldwide sales in millions of units."),
    "critic_score": ("verified", "Critics' review score on a 0-100 scale."),
    "critic_count": ("inferred", "Number of critics behind critic_score."),
    "user_score": ("verified", "Users' review score on a 0-10 scale."),
    "user_count": ("inferred", "Number of users behind user_score."),
    "developer": ("inferred", "Studio that developed the game. 'Unknown' if it was missing."),
    "rating": ("inferred", "Age rating code. K-A was merged into E."),
    "user_score_100": ("verified", "user_score multiplied by 10."),
    "has_critic_score": ("verified", "True if critic_score is present."),
    "has_user_score": ("verified", "True if user_score is present."),
}


def kind(series: pd.Series) -> str:
    if series.name == "year_of_release":
        return "temporal"
    if pd.api.types.is_numeric_dtype(series) and not pd.api.types.is_bool_dtype(series):
        return "numeric"
    return "categorical"


def schema(df: pd.DataFrame) -> str:
    """Compact column list for the planner prompt."""
    lines = []
    for c in df.columns:
        line = f"- {c} ({kind(df[c])})"
        if c in ("genre", "platform", "rating"):
            line += " values: " + ", ".join(sorted(map(str, df[c].dropna().unique())))
        lines.append(line)
    return "\n".join(lines)


def documents(df: pd.DataFrame) -> list[dict]:
    docs = []
    for c in df.columns:
        s = df[c]
        status, meaning = DESCRIPTIONS.get(c, ("inferred", "No description available."))
        examples = ", ".join(map(str, s.dropna().unique()[:3]))
        docs.append({"id": f"column-{c}", "title": f"Column {c}", "text":
                     f"Column: {c}\nType: {s.dtype} ({kind(s)})\nDescription ({status}): {meaning}\n"
                     f"Example values: {examples}\nMissing values: {int(s.isna().sum())} of {len(df)}"})

    def add(key, title, text):
        docs.append({"id": key, "title": title, "text": text})

    add("overview", "Dataset overview",
        f"{len(df)} rows and {len(df.columns)} columns. Each row is one game on one platform. "
        "Source: Video Game Sales with Ratings (Kaggle), data up to December 2016. "
        f"Columns: {', '.join(df.columns)}.")
    add("sales", "Sales columns",
        "Columns with sales information: " + ", ".join(c for c in df.columns if c.endswith("_sales"))
        + ". Regional columns add up to global_sales, apart from rounding.")
    for c in ("platform", "genre"):
        if c in df:
            add(f"values-{c}", f"Available {c} values",
                ", ".join(sorted(map(str, df[c].dropna().unique()))))
    add("limits", "Data quality limitations",
        "Many games have no critic or user score, and games with scores are not a random sample. "
        "Digital and recent sales may be under-represented. Correlation does not show cause.")
    add("cleaning", "How the data was cleaned",
        "Rows without name or genre were removed. Missing publisher, developer and rating became "
        "'Unknown'. 'tbd' user scores became missing. Two split duplicate records were merged. "
        "Missing scores were not filled in.")
    return docs
