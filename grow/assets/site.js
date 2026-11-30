"use strict";

const stationList = document.querySelector(".station-index");
if (stationList) {
  const choices = Array.from(stationList.querySelectorAll("[data-choose]"));
  const panels = choices.map(choice => document.getElementById("station-" + choice.dataset.choose));
  stationList.setAttribute("role", "tablist");
  stationList.setAttribute("aria-orientation", "vertical");

  function selectStation(index, changeUrl) {
    choices.forEach((choice, position) => {
      const selected = position === index;
      choice.setAttribute("aria-selected", String(selected));
      choice.tabIndex = selected ? 0 : -1;
      panels[position].hidden = !selected;
    });
    if (changeUrl) history.replaceState(null, "", "#" + panels[index].id);
  }

  function stationFromHash() {
    return panels.findIndex(panel => "#" + panel.id === window.location.hash);
  }

  choices.forEach((choice, index) => {
    const panel = panels[index];
    choice.setAttribute("role", "tab");
    choice.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", choice.id);
    panel.tabIndex = 0;

    choice.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      selectStation(index, true);
    });
    choice.addEventListener("keydown", event => {
      let next = index;
      switch (event.key) {
        case "ArrowDown": case "ArrowRight": next = (index + 1) % choices.length; break;
        case "ArrowUp": case "ArrowLeft": next = (index + choices.length - 1) % choices.length; break;
        case "Home": next = 0; break;
        case "End": next = choices.length - 1; break;
        case " ": break;
        default: return;
      }
      event.preventDefault();
      selectStation(next, true);
      choices[next].focus();
    });
  });
  selectStation(Math.max(stationFromHash(), 0), false);
  window.addEventListener("hashchange", () => {
    const index = stationFromHash();
    if (index !== -1) selectStation(index, false);
  });
}

const menu = document.querySelector(".mobile-nav");
if (menu) {
  menu.addEventListener("click", event => {
    if (event.target.closest("a")) menu.open = false;
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
}

const printButton = document.querySelector(".print-btn");
if (printButton) {
  printButton.hidden = false;
  const fields = Array.from(document.querySelectorAll("[data-answer]"));
  const printed = fields.map(field => {
    const output = document.createElement("span");
    output.className = "print-answer";
    field.classList.add("has-print-answer");
    field.after(output);
    return output;
  });
  function copyAnswers() {
    fields.forEach((field, index) => { printed[index].textContent = field.value; });
  }
  window.addEventListener("beforeprint", copyAnswers);
  printButton.addEventListener("click", () => {
    copyAnswers();
    window.print();
  });
}
