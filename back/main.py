from flask import Flask, render_template, request
app = Flask(__name__, template_folder='../front', static_folder='../static')

hidden__amount = 6

@app.route('/')
def hello():
    visited = 0
    for i in range(1, hidden__amount + 1):
        if request.cookies.get(f'c{i}', "0") == "1":
            visited += 1
    return render_template('index.html', hidden__visited=visited, hidden__amount=hidden__amount)

if __name__ == '__main__':
    app.run(debug=True)

