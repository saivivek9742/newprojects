from pathlib import Path

import pandas as pd
from flask import Flask, render_template, request

app = Flask(__name__)
movies = pd.read_csv(Path(__file__).with_name("movies.csv"))
tags = [set(f"{g} {k}".lower().split()) for g, k in zip(movies.genres, movies.keywords)]


def recommend(title, n=5):
    """Rank other movies by Jaccard similarity of their genre and keyword tags."""
    matches = movies.index[movies.title == title]
    if len(matches) == 0:
        return []
    i = matches[0]
    scores = [(len(tags[i] & t) / len(tags[i] | t), j) for j, t in enumerate(tags) if j != i]
    return [movies.title[j] for score, j in sorted(scores, reverse=True)[:n] if score > 0]


@app.route("/")
def home():
    selected = request.args.get("title", "")
    return render_template("index.html", titles=sorted(movies.title),
                           selected=selected, results=recommend(selected))


if __name__ == "__main__":
    app.run()
