const STORAGE_KEY = 'card-companion-cards';

const cardForm = document.getElementById('card-form');
const purchaseForm = document.getElementById('purchase-form');
const cardList = document.getElementById('card-list');
const noCardsMessage = document.getElementById('no-cards');
const suggestionBox = document.getElementById('suggestion');
const resetButton = document.getElementById('reset-cards');
const cardTemplate = document.getElementById('card-template');

function loadCards() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((card) => ({
        ...card,
        dueDate: card.dueDate ? new Date(card.dueDate) : null,
        statementDate: card.statementDate ? new Date(card.statementDate) : null,
        offerEnd: card.offerEnd ? new Date(card.offerEnd) : null,
      }));
    }
  } catch (error) {
    console.error('Unable to parse cards from storage', error);
  }
  return [];
}

function saveCards(cards) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(
      cards.map((card) => ({
        ...card,
        dueDate: card.dueDate ? card.dueDate.toISOString() : null,
        statementDate: card.statementDate ? card.statementDate.toISOString() : null,
        offerEnd: card.offerEnd ? card.offerEnd.toISOString() : null,
      }))
    )
  );
}

function formatDate(date) {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function daysUntil(date) {
  if (!date) return Infinity;
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffMs = startOfDate - startOfToday;
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

function createStatusPills(card) {
  const pills = [];
  const dueIn = daysUntil(card.dueDate);
  const statementIn = daysUntil(card.statementDate);

  if (Number.isFinite(dueIn)) {
    const duePill = document.createElement('span');
    duePill.className = 'status-pill' + (dueIn <= 5 ? ' due-soon' : '');
    duePill.textContent = dueIn < 0 ? `Due ${Math.abs(dueIn)} day(s) ago` : `Due in ${dueIn} day(s)`;
    pills.push(duePill);
  }

  if (Number.isFinite(statementIn)) {
    const statementPill = document.createElement('span');
    statementPill.className = 'status-pill statement-soon';
    statementPill.textContent =
      statementIn < 0 ? `Statement closed ${Math.abs(statementIn)} day(s) ago` : `Statement in ${statementIn} day(s)`;
    pills.push(statementPill);
  }

  return pills;
}

function renderCards(cards) {
  cardList.replaceChildren();
  if (cards.length === 0) {
    noCardsMessage.style.display = 'block';
    return;
  }

  noCardsMessage.style.display = 'none';
  const sorted = [...cards].sort((a, b) => {
    const dueComparison = (a.dueDate?.getTime() || Infinity) - (b.dueDate?.getTime() || Infinity);
    if (dueComparison !== 0) return dueComparison;
    return (a.statementDate?.getTime() || Infinity) - (b.statementDate?.getTime() || Infinity);
  });

  sorted.forEach((card) => {
    const fragment = cardTemplate.content.cloneNode(true);
    const titleEl = fragment.querySelector('.card-title');
    const subtitleEl = fragment.querySelector('.card-subtitle');
    const detailsEl = fragment.querySelector('.card-details');
    const offerEl = fragment.querySelector('.card-offers');
    const notesEl = fragment.querySelector('.card-notes');
    const deleteButton = fragment.querySelector('.delete-card');

    titleEl.textContent = card.name;
    subtitleEl.textContent = card.issuer ? card.issuer : 'Personal card';

    const dueDt = document.createElement('dt');
    dueDt.textContent = 'Payment due';
    const dueDd = document.createElement('dd');
    dueDd.textContent = card.dueDate ? formatDate(card.dueDate) : '—';

    const statementDt = document.createElement('dt');
    statementDt.textContent = 'Statement closes';
    const statementDd = document.createElement('dd');
    statementDd.textContent = card.statementDate ? formatDate(card.statementDate) : '—';

    const rewardDt = document.createElement('dt');
    rewardDt.textContent = 'Everyday rewards';
    const rewardDd = document.createElement('dd');
    rewardDd.textContent = card.baseReward || 'Add reward info';

    [dueDt, dueDd, statementDt, statementDd, rewardDt, rewardDd].forEach((node) => detailsEl.appendChild(node));

    const statusContainer = document.createElement('div');
    createStatusPills(card).forEach((pill) => statusContainer.appendChild(pill));
    detailsEl.appendChild(statusContainer);

    offerEl.style.display = '';
    if (card.offerSummary || card.offerCategories) {
      offerEl.innerHTML = '';
      if (card.offerSummary) {
        const summary = document.createElement('p');
        summary.innerHTML = `<strong>Offer:</strong> ${card.offerSummary}`;
        offerEl.appendChild(summary);
      }
      if (card.offerCategories) {
        const categories = document.createElement('p');
        categories.innerHTML = `<strong>Good for:</strong> ${card.offerCategories}`;
        offerEl.appendChild(categories);
      }
      if (card.offerEnd) {
        const endDate = document.createElement('p');
        const daysLeft = daysUntil(card.offerEnd);
        const label = daysLeft >= 0 ? `Ends in ${daysLeft} day(s)` : `Ended ${Math.abs(daysLeft)} day(s) ago`;
        endDate.innerHTML = `<strong>Offer end:</strong> ${formatDate(card.offerEnd)} • ${label}`;
        offerEl.appendChild(endDate);
      }
      if (card.offerBonus) {
        const bonus = document.createElement('p');
        bonus.innerHTML = `<strong>Bonus reward:</strong> +${card.offerBonus}x`;
        offerEl.appendChild(bonus);
      }
    } else {
      offerEl.style.display = 'none';
    }

    notesEl.style.display = '';
    if (card.notes) {
      notesEl.textContent = card.notes;
    } else {
      notesEl.style.display = 'none';
    }

    deleteButton.addEventListener('click', () => {
      const nextCards = cards.filter((item) => item.id !== card.id);
      saveCards(nextCards);
      renderCards(nextCards);
    });

    cardList.appendChild(fragment);
  });
}

function parseFormDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

cardForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const formData = new FormData(cardForm);

  const generateId = () => (crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

  const newCard = {
    id: generateId(),
    name: formData.get('card-name')?.toString().trim() || document.getElementById('card-name').value.trim(),
    issuer: formData.get('card-issuer')?.toString().trim() || '',
    dueDate: parseFormDate(formData.get('card-due-date')),
    statementDate: parseFormDate(formData.get('card-statement-date')),
    baseReward: formData.get('card-base-reward')?.toString().trim() || '',
    notes: formData.get('card-notes')?.toString().trim() || '',
    offerSummary: formData.get('card-offer')?.toString().trim() || '',
    offerCategories: formData.get('card-offer-categories')?.toString().trim() || '',
    offerEnd: parseFormDate(formData.get('card-offer-end')),
    offerBonus: formData.get('card-offer-bonus') ? Number(formData.get('card-offer-bonus')) : null,
  };

  if (!newCard.name || !newCard.dueDate || !newCard.statementDate) {
    alert('Please provide a card name, due date, and statement date.');
    return;
  }

  const existingCards = loadCards();
  const nextCards = [...existingCards, newCard];
  saveCards(nextCards);
  renderCards(nextCards);
  cardForm.reset();
  cardForm.querySelector('input').focus();
});

resetButton.addEventListener('click', () => {
  if (confirm('This will remove all saved cards from this browser. Continue?')) {
    localStorage.removeItem(STORAGE_KEY);
    renderCards([]);
  }
});

function scoreCardForPurchase(card, purchase) {
  let score = 0;
  if (card.baseReward) {
    const multiplier = parseFloat(card.baseReward.replace(/[^0-9.]/g, ''));
    if (!Number.isNaN(multiplier)) {
      score += multiplier;
    }
  }

  const keywords = card.offerCategories ? card.offerCategories.split(',').map((c) => c.trim().toLowerCase()) : [];
  const purchaseCategories = purchase.categories;

  const hasMatchingCategory = keywords.some((keyword) => purchaseCategories.includes(keyword));

  if (hasMatchingCategory) {
    score += 5;
  }

  if (card.offerBonus) {
    score += card.offerBonus;
  }

  if (card.offerEnd) {
    const daysLeft = daysUntil(card.offerEnd);
    if (daysLeft >= 0) {
      score += 3;
      if (daysLeft <= 7) {
        score += 2;
      }
    } else {
      score -= 2;
    }
  }

  if (card.dueDate) {
    const dueIn = daysUntil(card.dueDate);
    if (dueIn < 0) {
      score -= 5; // already overdue
    } else if (dueIn <= 3) {
      score -= 2; // avoid cutting it too close
    }
  }

  if (card.statementDate) {
    const statementIn = daysUntil(card.statementDate);
    if (statementIn <= 2 && statementIn >= 0) {
      score += 1; // highlight if statement closing soon
    }
  }

  return score;
}

purchaseForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const formData = new FormData(purchaseForm);
  const description = formData.get('purchase-description')?.toString().trim() || '';
  const amount = Number(formData.get('purchase-amount'));
  const date = parseFormDate(formData.get('purchase-date'));
  const categories = (formData.get('purchase-category') || '')
    .toString()
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  if (!description || !Number.isFinite(amount) || !date || categories.length === 0) {
    alert('Please describe the purchase, amount, category, and planned date.');
    return;
  }

  const cards = loadCards();
  if (cards.length === 0) {
    suggestionBox.innerHTML = '<p>Add a card first to get suggestions.</p>';
    return;
  }

  const scored = cards
    .map((card) => ({ card, score: scoreCardForPurchase(card, { categories, date, amount }) }))
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  if (!best || best.score <= 0) {
    suggestionBox.innerHTML = `<p>No stand-out card yet. Consider paying down balances or updating your offers.</p>`;
    return;
  }

  const reasons = [];
  if (best.card.offerCategories) {
    const keywords = best.card.offerCategories
      .split(',')
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
    const matched = categories.filter((category) => keywords.includes(category));
    if (matched.length > 0) {
      reasons.push(`Matches your ${matched.join(', ')} purchase.`);
    }
  }

  if (best.card.offerSummary) {
    reasons.push(`Offer: ${best.card.offerSummary}.`);
  }

  if (best.card.offerEnd) {
    const daysLeft = daysUntil(best.card.offerEnd);
    if (daysLeft >= 0) {
      reasons.push(`Offer ends in ${daysLeft} day(s).`);
    }
  }

  if (best.card.dueDate) {
    const dueIn = daysUntil(best.card.dueDate);
    if (dueIn <= 3 && dueIn >= 0) {
      reasons.push(`Make sure to pay by ${formatDate(best.card.dueDate)} (in ${dueIn} day(s)).`);
    }
  }

  suggestionBox.innerHTML = `
    <strong>Use ${best.card.name}</strong>
    <p>${reasons.join(' ') || 'This card currently has the highest overall reward score.'}</p>
  `;
});

const initialCards = loadCards();
renderCards(initialCards);
