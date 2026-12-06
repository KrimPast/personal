import os
from pathlib import Path

from flask import Flask, jsonify, render_template, request

app = Flask(__name__, template_folder="../front", static_folder="../static")

hidden__amount = 6


@app.route("/")
def hello():
    visited = sum(
        request.cookies.get(f"c{i}", "0") == "1"
        for i in range(1, hidden__amount + 1)
    )
    return render_template(
        "index.html",
        hidden__visited=visited,
        hidden__amount=hidden__amount,
    )


@app.route("/magic")
@app.route("/magic/")
def magic():
    static_dir = Path(app.static_folder)
    classicube_available = all(
        (static_dir / filename).is_file()
        for filename in ("classicube.js", "default.zip")
    )
    return render_template(
        "magic.html",
        classicube_available=classicube_available,
        default_server_host=os.environ.get("MAGIC_SERVER_HOST", ""),
        default_server_port=os.environ.get("MAGIC_SERVER_PORT", "25565"),
    )


@app.route("/healthz")
def healthz():
    return jsonify(status="ok")


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "5000")),
        debug=False,
    )
