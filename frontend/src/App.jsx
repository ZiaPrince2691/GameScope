const Todo = ({ children }) => <p className="note"><b>To be added:</b> {children}</p>

const About = () => (
  <section className="panel prose">
    <h2>Introduction</h2>
    <p>GameScope is a video game market intelligence platform for exploring historical sales and estimating a game’s global sales.</p>

    <h2>Objectives</h2>
    <p>Compare genres, platforms, publishers and regions, predict global sales, and answer gaming-market questions with cited sources.</p>

    <h2>Dataset</h2>
    <p>Video Game Sales with Ratings, from Kaggle. Each record is one game on one platform. Data ends in December 2016.</p>
    <Todo>dataset link.</Todo>

    <h2>Feature definitions</h2>
    <p>platform, genre, publisher and rating describe the game. year_of_release is its release year. na_sales, eu_sales, jp_sales, other_sales and global_sales are in millions of units. critic_score (0–100) and user_score (0–10) are review scores, with critic_count and user_count giving the number of reviews.</p>

    <h2>Data cleaning</h2>
    <p>The analysis uses a cleaned CSV. Unknown publishers are left out of publisher rankings, and games without a release year are left out of yearly charts.</p>
    <Todo>how missing values, duplicates, invalid records and data types were handled.</Todo>

    <h2>Exploratory data analysis</h2>
    <p>pandas and matplotlib were used to study sales distribution, platforms, genres, publishers, years, regions and review scores. Critic scores relate to sales more strongly (Pearson 0.25) than user scores (0.09).</p>

    <h2>Machine learning</h2>
    <p>The backend’s prediction endpoint estimates global sales from game attributes.</p>
    <Todo>model name, baseline, train/test split, MAE, RMSE and R².</Todo>

    <h2>AI assistant and RAG</h2>
    <p>Planned: retrieve passages from gaming documents, answer from them and show the sources. The chat screen is ready, but the retrieval service is not built yet.</p>

    <h2>Technologies</h2>
    <p>Python, pandas, NumPy, matplotlib, FastAPI, React, Recharts, Vite and Docker.</p>

    <h2>Workflow and architecture</h2>
    <p>Kaggle data → cleaning → analysis and model → FastAPI backend → React frontend.</p>

    <h2>Limitations</h2>
    <p>About half the games have no scores, and digital sales and recent releases may be under-represented. Correlation does not show cause, and a prediction is not a guarantee.</p>
  </section>
)