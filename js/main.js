let pressed = [];

document.addEventListener("keydown", function (event) {
    // Ignore typing inside form fields
    if (event.target.matches("input, textarea, [contenteditable]")) {
        return;
    }

    let key = event.key === " " ? "SPACE" : event.key;
    const links = [
        ["rukaml", "https://github.com/rukaml/rukaml"],
        ["scp", "https://scpfoundation.net/scp-5094"],
        ["backrooms", "https://web.archive.org/web/20261206162322/https://www.backroomswiki.ru/the-foundry"],
        ["github", "https://github.com/KrimPast"],
        ["itch", "https://krimpast.itch.io"]
    ];
    pressed = pressed.slice(-15);
    pressed.push(key);
    // console.log(pressed);
    for (const [name, link] of links) {
        if (pressed.slice(-name.length).join("").toLowerCase().localeCompare(name) == 0) {
            window.location.assign(link)
            return;
        }
    }
});