/* Paiement automatique + choix de licence : remplace la fenêtre "Acheter". */
(function () {
  const API = 'https://dtnqpcyjhpruizcgplqt.supabase.co/functions/v1/api';
  const MULT = { basic: 1, premium: 2, exclusive: 4 };
  const NAME = { free: 'Free', basic: 'Basic', premium: 'Premium', exclusive: 'Exclusive' };

  /* Ouverture de la fenêtre : on commence par le choix de la licence */
  window.openOrder = function (b) {
    if (!b) return;
    ord = { beat: b, base: b, license: 'basic' };
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    stepLicense();
  };

  function licBlock(k, en, fr, base) {
    const head = '<div class="opttitle">' + NAME[k] + '</div>';
    const price = k === 'free'
      ? '<div class="price">' + t('Free', 'Gratuit') + '</div>'
      : priceLine(Number(base.price) * MULT[k]);
    return '<div class="opt">' + head + price
      + '<p class="muted">' + t(en, fr) + '</p>'
      + '<button class="btn gold small" data-l="' + k + '" type="button">'
      + t('Choose ' + NAME[k], 'Choisir ' + NAME[k]) + '</button></div>';
  }

  window.stepLicense = function () {
    const base = ord.base;
    ord.beat = base;
    ord.license = 'basic';
    show('<h3 class="mt">' + esc(base.title) + '</h3>'
      + '<p class="muted">' + t('Choose your license.', 'Choisis ta licence.') + '</p>'
      + (base.allow_free ? licBlock('free', 'Approved non-commercial/demo use with producer credit.', 'Usage démo/non commercial autorisé avec crédit au producteur.', base) : '')
      + licBlock('basic', 'Limited commercial use under written terms.', 'Usage commercial limité selon les conditions écrites.', base)
      + licBlock('premium', 'Expanded commercial usage rights.', "Droits d'utilisation commerciale élargis.", base)
      + licBlock('exclusive', 'Exclusive agreement, subject to availability and contract.', 'Accord exclusif, selon disponibilité et contrat.', base));
    mBody.querySelectorAll('button[data-l]').forEach(function (x) {
      x.onclick = function () { pickLicense(x.dataset.l); };
    });
  };

  function pickLicense(k) {
    const base = ord.base;
    if (k === 'free') {
      show('<button class="back" id="bk">← ' + t('Back', 'Retour') + '</button>'
        + '<h3 class="mt">' + esc(base.title) + ' — Free</h3>'
        + '<p class="muted">' + t('The Free license is for demo and non-commercial use, with credit to the producer. Message me on WhatsApp to get it.', 'La licence Free est pour un usage démo et non commercial, avec crédit au producteur. Écris-moi sur WhatsApp pour l\'obtenir.') + '</p>'
        + '<button class="btn gold" id="freeWa" type="button">' + t('Ask on WhatsApp', 'Demander sur WhatsApp') + '</button>');
      document.getElementById('bk').onclick = stepLicense;
      document.getElementById('freeWa').onclick = function () { chat(base.title + ' (Free license)'); };
      return;
    }
    ord.license = k;
    /* le prix affiché = prix du beat x multiplicateur de la licence */
    ord.beat = Object.assign({}, base, { price: Number(base.price) * MULT[k] });
    stepMode();
  }

  window.stepMode = function () {
    const b = ord.beat;
    show('<button class="back" id="bkLic">← ' + t('Back', 'Retour') + '</button>'
      + '<h3 class="mt">' + esc(b.title) + ' — ' + NAME[ord.license] + '</h3>'
      + '<p class="muted">' + t('Choose how you want to pay.', 'Choisis comment tu veux payer.') + '</p>'
      + '<div class="opt"><div class="opttitle">' + t('Automatic payment', 'Paiement automatique') + '</div>'
      + priceLine(autoUsd(b.price))
      + '<p class="muted">' + t('Pay on a secure page. Your license and files arrive by email right away. The price is a little higher because it includes the payment service fees.', 'Paie sur une page sécurisée. Ta licence et tes fichiers arrivent par email tout de suite. Le prix est un peu plus élevé car il inclut les frais du service de paiement.') + '</p>'
      + '<p class="muted" style="font-size:12px"><b>' + t('Our advice:', 'Notre conseil :') + '</b> ' + t('choose this if you want your files immediately.', 'choisis ceci si tu veux tes fichiers tout de suite.') + '</p>'
      + '<label>' + t('Your email (your files will be sent here)', 'Ton email (tes fichiers seront envoyés ici)') + '</label>'
      + '<input id="a_email" type="email" maxlength="120" autocomplete="email">'
      + '<button class="btn gold small" id="goAuto" type="button">' + t('Pay automatically', 'Payer automatiquement') + '</button>'
      + '<p class="muted" id="a_msg" style="font-size:13px"></p></div>'
      + '<div class="opt"><div class="opttitle">' + t('Manual payment (NatCash or MonCash)', 'Paiement manuel (NatCash ou MonCash)') + '</div>'
      + priceLine(b.price)
      + '<p class="muted">' + t('Standard price. You send the money from your phone, then enter your transaction number. I check your payment, then your license and files are emailed to you. It takes a little longer than automatic payment.', "Prix normal. Tu envoies l'argent depuis ton téléphone, puis tu saisis ton numéro de transaction. Je vérifie ton paiement, puis ta licence et tes fichiers te sont envoyés par email. Cela prend un peu plus de temps que le paiement automatique.") + '</p>'
      + '<p class="muted" style="font-size:12px"><b>' + t('Our advice:', 'Notre conseil :') + '</b> ' + t('choose this for the best price if you can wait a little.', 'choisis ceci pour le meilleur prix si tu peux attendre un peu.') + '</p>'
      + '<button class="btn gold small" id="goManual">' + t('Choose manual payment', 'Choisir le paiement manuel') + '</button></div>');
    document.getElementById('bkLic').onclick = stepLicense;
    document.getElementById('goManual').onclick = stepMethod;
    document.getElementById('goAuto').onclick = payAuto;
  };

  /* Formulaire du paiement manuel : identique à celui du site, avec la licence en plus */
  window.stepForm = function (m) {
    const b = ord.beat, n = NUMS[m];
    show('<button class="back" id="bk">← ' + t('Back', 'Retour') + '</button>'
      + '<h3 class="mt">' + t('Pay with', 'Payer avec') + ' ' + n.name + '</h3>'
      + '<ol class="steps">'
      + '<li>' + t('Send', 'Envoie') + ' <b>' + htg(b.price) + ' HTG</b> ' + t('to this ' + n.name + ' number:', 'à ce numéro ' + n.name + ' :') + ' <b>' + n.label + '</b><br><button class="btn gold small copy" id="cpy" type="button">' + t('Copy number', 'Copier le numéro') + '</button></li>'
      + '<li>' + t('You will receive an SMS with a transaction number.', 'Tu recevras un SMS avec un numéro de transaction.') + '</li>'
      + '<li>' + t('Fill in the form below and submit.', 'Remplis le formulaire ci-dessous et envoie-le.') + '</li></ol>'
      + '<p class="muted" style="font-size:12px">' + esc(b.title) + ' (' + NAME[ord.license] + ') = $' + Number(b.price).toFixed(2) + ' · 1 USD = ' + RATE + ' HTG</p>'
      + '<form id="orderForm">'
      + '<label>' + t('Full name', 'Nom complet') + '</label><input id="o_name" required maxlength="80" autocomplete="name">'
      + '<label>' + t('Email (your license will be sent here)', 'Email (ta licence sera envoyée ici)') + '</label><input id="o_email" type="email" required maxlength="120" autocomplete="email">'
      + '<label>' + t('Transaction number (from the SMS)', 'Numéro de transaction (reçu par SMS)') + '</label><input id="o_ref" required minlength="4" maxlength="60">'
      + '<button class="btn gold" id="o_btn" type="submit">' + t('I have paid — submit my order', "J'ai payé — envoyer ma commande") + '</button></form>'
      + '<p class="muted" id="o_msg" style="font-size:13px"></p>');
    document.getElementById('bk').onclick = stepMethod;
    document.getElementById('cpy').onclick = async function () {
      const c = document.getElementById('cpy');
      try { await navigator.clipboard.writeText(n.copy); c.textContent = current === 'fr' ? 'Copié ✓' : 'Copied ✓'; }
      catch (e) { c.textContent = n.copy; }
    };
    document.getElementById('orderForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      const btn = document.getElementById('o_btn'), msg = document.getElementById('o_msg');
      btn.disabled = true; msg.textContent = current === 'fr' ? 'Envoi en cours...' : 'Sending...';
      const row = {
        customer_name: document.getElementById('o_name').value.trim(),
        customer_email: document.getElementById('o_email').value.trim(),
        beat_id: b.id,
        payment_method: m,
        transaction_reference: document.getElementById('o_ref').value.trim(),
        license: ord.license,
        status: 'pending'
      };
      try {
        const { error } = await sbClient.from('orders').insert(row);
        if (error) { msg.textContent = (current === 'fr' ? 'Erreur : ' : 'Error: ') + error.message; btn.disabled = false; return; }
        stepDone();
      } catch (err) {
        msg.textContent = (current === 'fr' ? 'Erreur : ' : 'Error: ') + err.message; btn.disabled = false;
      }
    });
  };

  async function payAuto() {
    const b = ord.beat;
    const msg = document.getElementById('a_msg');
    const bt = document.getElementById('goAuto');
    const email = document.getElementById('a_email').value.trim();
    const fr = current === 'fr';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      msg.textContent = fr ? 'Entre un email valide.' : 'Enter a valid email.';
      return;
    }
    bt.disabled = true;
    msg.textContent = fr ? 'Redirection vers le paiement...' : 'Redirecting to payment...';
    try {
      const r = await fetch(API + '/create-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ beatId: b.id, email: email, license: ord.license })
      });
      const d = await r.json().catch(function () { return {}; });
      if (d.payment_url) { window.location.href = d.payment_url; return; }
      msg.textContent = (fr ? 'Paiement automatique indisponible. Code : ' : 'Automatic payment unavailable. Code: ')
        + r.status + ' / ' + (d.error || 'inconnu') + (d.message ? ' / ' + d.message : '');
    } catch (e) {
      msg.textContent = (fr ? 'Erreur réseau : ' : 'Network error: ') + e.message;
    }
    bt.disabled = false;
  }
})();
