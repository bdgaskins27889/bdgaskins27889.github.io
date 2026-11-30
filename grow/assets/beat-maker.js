"use strict";

(() => {
  const consoleElement = document.querySelector("[data-sequencer]");
  if (!consoleElement) return;

  const voices = [
    { name: "Bucket kick", tone: "kick", color: "#f6cf62", steps: [0, 4] },
    { name: "Wood tap", tone: "wood", color: "#bee49c", steps: [2, 6] },
    { name: "Seed shake", tone: "seed", color: "#f2ad82", steps: [0, 3, 4, 7] }
  ];
  const counts = ["1", "1 &", "2", "2 &", "3", "3 &", "4", "4 &"];
  const tracks = document.getElementById("groove-tracks");
  const tempo = document.getElementById("groove-tempo");
  const bpm = document.getElementById("groove-bpm");
  const playButton = document.getElementById("groove-play");
  const playLabel = document.getElementById("groove-play-label");
  const status = document.getElementById("groove-status");
  const state = voices.map(voice => counts.map((_, step) => voice.steps.includes(step)));
  const pads = [];
  let playing = false;
  let run = 0;
  let context, master, noise;
  let timer, step, nextTime;
  const highlights = new Set();

  function renderPad(row, column) {
    pads[row][column].setAttribute("aria-pressed", String(state[row][column]));
  }

  voices.forEach((voice, row) => {
    const group = document.createElement("div");
    group.className = "groove-row " + voice.tone;
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", voice.name);
    const name = document.createElement("strong");
    name.className = "groove-name";
    name.textContent = voice.name;
    const steps = document.createElement("div");
    steps.className = "groove-steps";
    pads[row] = counts.map((label, column) => {
      const pad = document.createElement("button");
      pad.className = "groove-step";
      pad.type = "button";
      pad.textContent = label;
      pad.setAttribute("aria-label", voice.name + ", beat " + label.replace("&", "and"));
      pad.setAttribute("aria-pressed", String(state[row][column]));
      pad.addEventListener("click", () => {
        state[row][column] = !state[row][column];
        renderPad(row, column);
      });
      pad.addEventListener("keydown", event => {
        let r = row, c = column;
        switch (event.key) {
          case "ArrowRight": c = (c + 1) % counts.length; break;
          case "ArrowLeft": c = (c + counts.length - 1) % counts.length; break;
          case "ArrowDown": r = (r + 1) % voices.length; break;
          case "ArrowUp": r = (r + voices.length - 1) % voices.length; break;
          case "Home": c = 0; break;
          case "End": c = counts.length - 1; break;
          default: return;
        }
        event.preventDefault();
        pads[r][c].focus();
      });
      steps.append(pad);
      return pad;
    });
    group.append(name, steps);
    tracks.append(group);
  });
  consoleElement.hidden = false;

  function movePlayhead(column) {
    pads.forEach(row => row.forEach((pad, i) => {
      pad.toggleAttribute("data-playing", i === column);
    }));
  }

  async function enableAudio() {
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) return false;
    try {
      if (!context) {
        context = new AudioEngine();
        master = context.createGain();
        master.gain.value = 0.32;
        master.connect(context.destination);
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.13), context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (context.state !== "running") await context.resume();
      return context.state === "running";
    } catch {
      return false;
    }
  }

  function sound(row, at) {
    const hit = context.createGain();
    const duration = [0.24, 0.075, 0.095][row];
    const source = row === 2 ? context.createBufferSource() : context.createOscillator();
    let filter;
    if (row === 2) {
      source.buffer = noise;
      filter = context.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 3700;
      source.connect(filter).connect(hit);
    } else {
      source.type = row === 0 ? "sine" : "triangle";
      source.frequency.setValueAtTime(row === 0 ? 146 : 690, at);
      source.frequency.exponentialRampToValueAtTime(row === 0 ? 45 : 304, at + duration * 0.7);
      source.connect(hit);
    }
    hit.gain.setValueAtTime(0.0001, at);
    hit.gain.exponentialRampToValueAtTime([0.8, 0.36, 0.28][row], at + 0.004);
    hit.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    hit.connect(master);
    source.onended = () => {
      source.disconnect();
      if (filter) filter.disconnect();
      hit.disconnect();
    };
    source.start(at);
    source.stop(at + duration + 0.007);
  }

  function stop(message) {
    playing = false;
    run++;
    clearTimeout(timer);
    highlights.forEach(id => clearTimeout(id));
    highlights.clear();
    if (master && context) master.gain.value = 0;
    movePlayhead(-1);
    playButton.setAttribute("aria-pressed","false");
    playLabel.textContent = "Play rhythm";
    status.textContent = message || "Rhythm stopped.";
  }

  function schedule(audio, token) {
    if (!playing || token !== run) return;
    const now = performance.now() / 1000;
    while (nextTime < now + 0.09) {
      const currentStep = step;
      const delay = Math.max(0, nextTime - now);
      if (audio && context.state === "running") {
        state.forEach((row, i) => { if (row[currentStep]) sound(i, context.currentTime + delay); });
      }
      const id = setTimeout(() => {
        highlights.delete(id);
        if (playing && token === run) movePlayhead(currentStep);
      }, delay * 1000);
      highlights.add(id);
      nextTime = Math.max(nextTime, now) + 30 / Number(tempo.value);
      step = (step + 1) % counts.length;
    }
    timer = setTimeout(() => schedule(audio, token), 30);
  }

  playButton.addEventListener("click", async () => {
    if (playing) { stop(); return; }
    playing = true;
    const token = ++run;
    playButton.setAttribute("aria-pressed","true");
    playLabel.textContent = "Stop rhythm";
    const audio = await enableAudio();
    if (token !== run || !playing) return;
    if (audio) master.gain.value = 0.32;
    step = 0;
    nextTime = performance.now() / 1000 + 0.045;
    status.textContent = audio ? "Playing your rhythm." : "Showing the pulse visually. Audio is unavailable in this browser.";
    schedule(audio, token);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing) stop("Playback paused when you left the page.");
  });
  window.addEventListener("pagehide", () => { if (playing) stop(); });
  tempo.addEventListener("input", () => {
    bpm.value = tempo.value + " BPM";
    tempo.setAttribute("aria-valuetext", tempo.value + " beats per minute");
  });
  document.getElementById("groove-reset").addEventListener("click", () => {
    voices.forEach((voice,row) => counts.forEach((_,col) => {
      state[row][col] = voice.steps.includes(col);
      renderPad(row,col);
    }));
    tempo.value = "92";
    tempo.dispatchEvent(new Event("input"));
    status.textContent = "Starter rhythm restored at 92 beats per minute.";
  });

  const saveButton = document.getElementById("groove-export");
  saveButton.addEventListener("click", async () => {
    saveButton.disabled = true;
    try {
      const art = document.createElement("canvas");
      art.width = 1200; art.height = 760;
      const pen = art.getContext("2d");
      if (!pen) throw Error("Canvas unavailable");
      pen.fillStyle = "#10271a"; pen.fillRect(0, 0, art.width, art.height);
      pen.fillStyle = "#f6cf62"; pen.fillRect(0, 0, art.width, 10);
      pen.font = '700 24px "DM Sans", sans-serif';
      pen.fillText("GROW SOUNDLAB   /   FROM ROOTS TO RHYTHMS", 65, 86);
      pen.fillStyle = "#fff9e8"; pen.font = '700 84px "Barlow Condensed", sans-serif';
      pen.fillText("My garden beat", 62, 180);
      pen.font = '600 30px "DM Sans", sans-serif'; pen.textAlign = "right";
      pen.fillText(tempo.value + " BPM", 1135, 170);
      const startX = 340, dx = 101;
      pen.font = '500 23px "DM Sans", sans-serif'; pen.textAlign = "center";
      counts.forEach((v,i) => { pen.fillText(v,startX+i*dx,264); });
      voices.forEach((voice,row) => {
        const y = 336 + row * 99;
        pen.textAlign = "left"; pen.fillStyle = "#fff9e8"; pen.font = '600 31px "DM Sans", sans-serif';
        pen.fillText(voice.name,65,y+10);
        pen.strokeStyle = "#829982"; pen.lineWidth = 2;
        pen.beginPath(); pen.moveTo(startX,y); pen.lineTo(startX+7*dx,y); pen.stroke();
        state[row].forEach((on,i) => {
          const x = startX+i*dx;
          pen.beginPath(); pen.ellipse(x,y,23,14,-0.5,0,2*Math.PI);
          pen.fillStyle = on ? voice.color : "#10271a"; pen.fill();
          pen.strokeStyle = on ? voice.color : "#9ab39d"; pen.lineWidth = 2.5; pen.stroke();
          if (on) {
            pen.strokeStyle = "#294732"; pen.beginPath();
            pen.moveTo(x-8,y+4); pen.lineTo(x+8,y-4); pen.stroke();
          }
        });
      });
      pen.fillStyle = "#cfdbcc"; pen.font = '400 24px "DM Sans", sans-serif';
      pen.fillText("Filled seeds play. Count each row from left to right.",65,635);
      pen.fillStyle = "#f6cf62"; pen.font = '600 22px "DM Sans", sans-serif';
      pen.fillText("bdgaskins27889.github.io/grow/",65,705);
      const blob = await new Promise(resolve => art.toBlob(resolve,"image/png"));
      if (!blob) throw Error("Image unavailable");
      const url = URL.createObjectURL(blob);
      const download = document.createElement("a");
      download.href = url; download.download = "grow-beat-" + tempo.value + "bpm.png";
      document.body.append(download); download.click(); download.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      status.textContent = "Your rhythm card is ready to save.";
    } catch {
      status.textContent = "This browser could not create the image. You can record your rhythm in the beat map worksheet.";
    } finally {
      saveButton.disabled = false;
    }
  });
})();
