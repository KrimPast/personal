let pressed = [];

let press_input = document.getElementById('press_input');

document.addEventListener("keydown", function (event) {
    // Ignore typing inside form fields
    if (event.target.matches("input, textarea, [contenteditable]")) {
        return;
    }
    press_input.classList.add("error");
    press_input.classList.remove("valid");

    let key = event.key === " " ? "SPACE" : event.key;
    press_input.querySelector('input').value = key.toUpperCase();

    const links = [
        ["rukaml", "https://github.com/rukaml/rukaml", "Я верю, что в будущем Rukaml станет великим компилятором."],
        ["scp", "https://scpfoundation.net/scp-5094", "Один из моих любимых SCP-объектов. За полным списком пишите в ЛС."],
        ["backrooms", "https://web.archive.org/web/20261206162322/https://www.backroomswiki.ru/the-foundry", "Люблю атмосферу Закулисья, хоть этот проект не такой большой, как три буквы, но в нём есть особенный шарм."],
        ["github", "https://github.com/KrimPast", "Просто страница на мой Гитхаб"],
        ["itch", "https://krimpast.itch.io", "Страница, где хранятся мои игры, сделанные на Unity ещё перед поступлением."]
    ];
    pressed = pressed.slice(-15);
    pressed.push(key);
    console.log(document.cookie);
    let i = 1;
    for (const [name, link, msg] of links) {
        if (pressed.slice(-name.length).join("").toLowerCase().localeCompare(name) == 0) {
            press_input.classList.remove("error");
            press_input.classList.add("valid");
            document.cookie = "c" + i + "=1";
            setTimeout(() => {
                alert("Ты нашёл секретку #" + i + "!\n" + msg);
                window.location.assign(link);
            }, 100);
            return;
        }
        i += 1;
    }
});
document.getElementById('link__arch').addEventListener('click', function (event) {
    event.preventDefault(); // Prevent default link navigation
    alert("Ты нашёл секретку #6.\nЯ надеюсь, что ты установишь Arch Linux и перестанешь сидеть на своём FreeBSD.")
    document.cookie = "c6=1"
    window.location.assign("https://archlinux.org");
});