/* Paiement automatique : remplace la fenêtre "Acheter" pour activer le bouton automatique.
   À charger APRÈS le script principal : <script src="auto-pay.js"></script> avant </body>. */
(function () {
  const API = 'https://dtnqpcyjhpruizcgplqt.supabase.co/functions/v1/api';
  window.stepMode = function () {
    const b = ord.beat;
    show('<h3 class="mt">' + esc(b.title) + '</h3>'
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
    document.getElementById('goManual').onclick = stepMethod;
    document.getElementById('goAuto').onclick = payAuto;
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
        body: JSON.stringify({ beatId: b.id, email: email })
      });
      const d = await r.json();
      if (d.payment_url) { window.location.href = d.payment_url; return; }
      msg.textContent = fr ? 'Paiement automatique indisponible. Essaie le paiement manuel.' : 'Automatic payment unavailable. Try manual payment.';
    } catch (e) {
      msg.textContent = fr ? 'Erreur réseau. Réessaie.' : 'Network error. Try again.';
    }
    bt.disabled = false;
  }
})();
