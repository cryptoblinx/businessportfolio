const TOAST_MS = 3400;
const LETTER_MS = 30;

function element(id) {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing UI element #${id}`);
  return node;
}

export function createUI() {
  const nodes = {
    money: element('money'),
    rate: element('rate'),
    heading: element('heading'),
    objective: element('objective'),
    inventory: element('inventory'),
    prompt: element('prompt'),
    dialogue: element('dialogue'),
    speaker: element('speaker'),
    line: element('line'),
    hint: element('hint'),
    choices: element('choices'),
    toast: element('toast'),
    start: element('start'),
    startButton: element('start-button'),
    loading: element('loading'),
    card: element('card'),
    cardEyebrow: element('card-eyebrow'),
    cardTitle: element('card-title'),
    cardBody: element('card-body'),
    cardNext: element('card-next'),
    cardButton: element('card-button'),
    cardLink: element('card-link'),
    mute: element('mute'),
  };

  let dialogue = null;
  let choice = null;
  let toastTimer = null;
  let typing = null;
  let onLetter = null;

  // The words not said yet are in the box but invisible, so the box never changes size.
  function showLetters(count) {
    const text = dialogue.lines[dialogue.index];
    const unspoken = document.createElement('span');
    unspoken.className = 'unspoken';
    unspoken.textContent = text.slice(count);
    nodes.line.replaceChildren(text.slice(0, count), unspoken);
  }

  function stopTyping() {
    clearInterval(typing);
    typing = null;
  }

  // Lines are typed out a letter at a time so the cat can babble along.
  function renderLine() {
    const text = dialogue.lines[dialogue.index];
    const { speaker } = dialogue;
    let count = 0;
    stopTyping();
    nodes.speaker.textContent = speaker;
    showLetters(0);
    typing = setInterval(() => {
      count += 1;
      showLetters(count);
      onLetter?.(text[count - 1], speaker, count);
      if (count >= text.length) stopTyping();
    }, LETTER_MS);
  }

  function closeDialogue() {
    stopTyping();
    dialogue = null;
    choice = null;
    nodes.dialogue.hidden = true;
    nodes.choices.hidden = true;
    nodes.hint.hidden = false;
  }

  function pickChoice(index) {
    if (!choice || !choice.options[index]) return false;
    const { options, onPick } = choice;
    closeDialogue();
    onPick(options[index].value);
    return true;
  }

  return {
    setMoney(amount, rate) {
      nodes.money.textContent = `$${Math.floor(amount).toLocaleString('en-US')}`;
      nodes.rate.textContent = `+$${rate}/s`;
      nodes.rate.classList.toggle('is-hot', rate > 1);
    },

    // Phones have no keys, so the hint talks about tapping instead.
    setTouchMode() {
      nodes.hint.textContent = 'Tap to continue';
    },

    onMuteClick(callback) {
      nodes.mute.addEventListener('click', () => {
        callback();
        // Give the keyboard back to the game so Space does not press the button again.
        nodes.mute.blur();
      });
    },

    setMuted(muted) {
      nodes.mute.textContent = muted ? 'Sound off' : 'Sound on';
      nodes.mute.setAttribute('aria-pressed', String(muted));
    },

    setHeading(text) {
      nodes.heading.textContent = text;
    },

    setObjective(text) {
      nodes.objective.textContent = text;
    },

    // Gadgets (items in `usable`) show a Q key and can be clicked; things being carried cannot.
    setInventory(items, usable = new Set(), onUse = null) {
      nodes.inventory.replaceChildren(...items.map((item) => {
        const chip = document.createElement('li');
        if (!usable.has(item)) {
          chip.textContent = item;
          return chip;
        }
        const button = document.createElement('button');
        button.type = 'button';
        const key = document.createElement('kbd');
        key.textContent = 'Q';
        button.append(key, item);
        button.addEventListener('click', () => onUse?.(item));
        chip.classList.add('is-gadget');
        chip.append(button);
        return chip;
      }));
      nodes.inventory.hidden = items.length === 0;
    },

    setPrompt(text) {
      nodes.prompt.hidden = !text;
      if (text) nodes.prompt.textContent = text;
    },

    showDialogue(speaker, lines, onDone) {
      dialogue = { speaker, lines, index: 0, onDone };
      nodes.dialogue.hidden = false;
      nodes.choices.hidden = true;
      nodes.hint.hidden = false;
      renderLine();
    },

    // A question with numbered answers. Picked with the number keys or by clicking.
    showChoice(speaker, text, options, onPick) {
      dialogue = { speaker, lines: [text], index: 0 };
      choice = { options, onPick };
      nodes.dialogue.hidden = false;
      nodes.hint.hidden = true;
      nodes.choices.hidden = false;
      nodes.choices.replaceChildren(...options.map((option, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = `${index + 1} · ${option.label}`;
        button.addEventListener('click', (event) => {
          event.stopPropagation();
          pickChoice(index);
        });
        return button;
      }));
      renderLine();
    },

    pickChoice,
    isChoiceOpen: () => choice !== null,

    // Returns true if a dialogue was open and consumed the input.
    advanceDialogue() {
      if (!dialogue) return false;
      if (choice) return true;
      // The first press finishes the line; the next one moves on.
      if (typing) {
        stopTyping();
        showLetters(dialogue.lines[dialogue.index].length);
        return true;
      }
      dialogue.index += 1;
      if (dialogue.index < dialogue.lines.length) {
        renderLine();
        return true;
      }
      const { onDone } = dialogue;
      closeDialogue();
      onDone?.();
      return true;
    },

    isDialogueOpen: () => dialogue !== null,

    // Called for every letter as it appears: (letter, speaker, how many so far).
    onLetter(callback) { onLetter = callback; },

    toast(text) {
      nodes.toast.textContent = text;
      nodes.toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { nodes.toast.hidden = true; }, TOAST_MS);
    },

    setLoading(text) {
      nodes.loading.textContent = text;
    },

    onStart(callback) {
      nodes.startButton.disabled = false;
      nodes.startButton.addEventListener('click', () => {
        nodes.start.hidden = true;
        callback();
      }, { once: true });
    },

    // Full-screen card between floors and at the end. `onButton` is skipped when there is no button.
    showCard(content, onButton) {
      nodes.cardEyebrow.textContent = content.eyebrow;
      nodes.cardTitle.textContent = content.title;
      nodes.cardBody.replaceChildren(...content.body.map((text) => {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        return paragraph;
      }));
      nodes.cardNext.textContent = content.next;
      nodes.cardButton.hidden = !content.button;
      if (content.button) {
        nodes.cardButton.textContent = content.button;
        nodes.cardButton.disabled = false;
        nodes.cardButton.onclick = () => {
          nodes.cardButton.disabled = true;
          onButton?.();
        };
      }
      // The last card sends the player somewhere real instead of to another floor.
      nodes.cardLink.hidden = !content.link;
      if (content.link) {
        nodes.cardLink.textContent = content.link.label;
        nodes.cardLink.href = content.link.url;
      }
      nodes.card.hidden = false;
    },

    hideCard() {
      nodes.card.hidden = true;
    },
  };
}
