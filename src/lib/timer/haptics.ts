let iosSwitch: HTMLLabelElement | undefined;

function switchLabel(): HTMLLabelElement {
    if (iosSwitch?.isConnected) return iosSwitch;
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.tabIndex = -1;
    input.id = "timer-haptic-switch";
    const label = document.createElement("label");
    label.htmlFor = input.id;
    label.setAttribute("aria-hidden", "true");
    label.append(input);
    label.style.display = "none";
    document.body.append(label);
    iosSwitch = label;
    return label;
}

export function tap() {
    if (typeof navigator.vibrate === "function") {
        navigator.vibrate(20);
        return;
    }
    switchLabel().click();
}
