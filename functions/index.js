/* ============================================================================
   PurrModoro — Firebase Cloud Functions (Blaze)
   Mercado Pago (PIX/Cartão BRL), Stripe (USD Global) & Adote um Dev (24 Drops)
   ============================================================================ */

const crypto = require('node:crypto');
const { onRequest, onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();

const DEFAULT_LIFETIME_VIP_EMAILS = ['melanciacomics@gmail.com'];

function getLifetimeVipEmails() {
  const raw = process.env.LIFETIME_VIP_EMAILS;
  if (!raw || !raw.trim()) return DEFAULT_LIFETIME_VIP_EMAILS;
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

const SUPPORTER_SECRET_POOL = [
  'cat_sec_galaxy',
  'cat_sec_gold',
  'cat_sec_cyber',
  'cat_sec_sunset',
  'cat_sec_dino_pink',
  'cat_sec_dino_gold',
  'cat_sec_dino_purple',
  'hat_sec_astronaut',
  'hat_sec_viking',
  'hat_sec_pirate',
  'hat_sec_flower_crown',
  'hat_sec_rgb_ears',
  'hat_sec_detective',
  'hat_sec_party',
  'hat_sec_ufo',
  'hat_sec_propeller',
  'hat_sec_samurai',
  'hat_sec_cowboy',
  'hat_sec_devil_horns',
  'hat_sec_unicorn',
  'hat_sec_grad_cap',
  'hat_sec_coffee_cup',
  'hat_sec_sakura_pin',
  'theme_sec_starlight',
];

const PRODUCTS = {
  supporter_monthly: { type: 'supporter', coins: 300, priceBRL: 14.9, priceUSD: 299 },
  coins_300: { type: 'coins', coins: 300, priceBRL: 5.9, priceUSD: 129 },
  coins_800: { type: 'coins', coins: 800, priceBRL: 12.9, priceUSD: 249 },
  coins_2200: { type: 'coins', coins: 2200, priceBRL: 29.9, priceUSD: 549 },
};

function getYearMonth() {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

function safeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA.length === 0 || normA.length !== normB.length) return false;
  try {
    const bufA = Buffer.from(normA, 'hex');
    const bufB = Buffer.from(normB, 'hex');
    if (bufA.length === 0 || bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function verifyStripeSignature(rawBody, sigHeader, secret) {
  if (!rawBody || !sigHeader || !secret) return false;
  const parts = String(sigHeader).split(',');
  let timestamp = '';
  const signatures = [];
  for (const part of parts) {
    const [k, v] = part.split('=');
    if (k === 't' && v) timestamp = v.trim();
    if (k === 'v1' && v) signatures.push(v.trim());
  }
  if (!timestamp || signatures.length === 0) return false;

  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
    return false;
  }

  const payload = `${timestamp}.${rawBody.toString('utf8')}`;
  const expected = crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
  return signatures.some((sig) => safeHexEqual(sig, expected));
}

function verifyMercadoPagoSignature(req, paymentId, secret) {
  const xSignature = req.headers['x-signature'];
  const xRequestId = req.headers['x-request-id'];
  if (!xSignature || !xRequestId || !paymentId || !secret) return false;

  let ts = '';
  let v1 = '';
  for (const part of String(xSignature).split(',')) {
    const [k, v] = part.split('=');
    if (k?.trim() === 'ts' && v) ts = v.trim();
    if (k?.trim() === 'v1' && v) v1 = v.trim();
  }
  if (!ts || !v1) return false;

  const manifest = `id:${String(paymentId).toLowerCase()};request-id:${String(xRequestId)};ts:${ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest, 'utf8').digest('hex');
  return safeHexEqual(v1, expected);
}

async function grantSupporterDropTx(uid) {
  const userRef = db.collection('users').doc(uid);
  const curMonth = getYearMonth();

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const data = snap.exists ? snap.data() : {};
    const unlockedSecrets = Array.isArray(data.unlockedSecretIds) ? [...data.unlockedSecretIds] : [];
    const supporter = data.supporter || { active: false, since: null, lastClaimMonth: null };

    if (!supporter.active) {
      throw new HttpsError('failed-precondition', 'Assinatura Adote um Dev inativa.');
    }
    if (supporter.lastClaimMonth === curMonth) {
      throw new HttpsError('already-exists', 'Brinde mensal já resgatado neste mês.');
    }

    const remaining = SUPPORTER_SECRET_POOL.filter((id) => !unlockedSecrets.includes(id));
    const chosenId = remaining.length
      ? remaining[Math.floor(Math.random() * remaining.length)]
      : null;

    const updates = {
      coins: FieldValue.increment(PRODUCTS.supporter_monthly.coins),
      supporter: {
        active: true,
        since: supporter.since || new Date().toISOString(),
        lastClaimMonth: curMonth,
      },
      updatedAt: new Date().toISOString(),
    };

    if (chosenId) {
      updates.unlockedSecretIds = FieldValue.arrayUnion(chosenId);
      if (chosenId.startsWith('cat_')) {
        updates.unlockedCats = FieldValue.arrayUnion(chosenId);
      } else if (chosenId.startsWith('hat_')) {
        updates.unlockedHats = FieldValue.arrayUnion(chosenId);
      } else if (chosenId.startsWith('furn_')) {
        updates.ownedItems = {
          [chosenId]: FieldValue.increment(1),
        };
      } else if (chosenId === 'theme_sec_starlight') {
        updates.unlockedThemes = FieldValue.arrayUnion('starlight');
      }
    }

    tx.set(userRef, updates, { merge: true });
    return { month: curMonth, coinsAdded: PRODUCTS.supporter_monthly.coins, dropId: chosenId };
  });
}

async function fulfillPurchaseAtomic({ purchaseDocId, uid, productId, provider }) {
  const product = PRODUCTS[productId];
  if (!uid || !product) return { ignored: true };

  const purchaseRef = db.collection('purchases').doc(purchaseDocId);
  const userRef = db.collection('users').doc(uid);

  const txResult = await db.runTransaction(async (tx) => {
    const existing = await tx.get(purchaseRef);
    if (existing.exists) {
      return { duplicate: true };
    }

    const userSnap = await tx.get(userRef);
    const userData = userSnap.exists ? userSnap.data() : {};
    const nowIso = new Date().toISOString();

    tx.set(purchaseRef, {
      uid,
      productId,
      provider,
      coins: product.coins,
      createdAt: nowIso,
    });

    if (product.type === 'supporter') {
      const existingSupporter = userData.supporter || {};
      tx.set(
        userRef,
        {
          supporter: {
            active: true,
            since: existingSupporter.since || nowIso,
            lastClaimMonth: existingSupporter.lastClaimMonth || null,
          },
          updatedAt: nowIso,
        },
        { merge: true }
      );
      return { granted: true, isSupporter: true };
    }

    tx.set(
      userRef,
      {
        coins: FieldValue.increment(product.coins),
        updatedAt: nowIso,
      },
      { merge: true }
    );
    return { granted: true, isSupporter: false };
  });

  if (txResult.isSupporter) {
    try {
      await grantSupporterDropTx(uid);
    } catch (err) {
      // Se o brinde deste mês já foi resgatado, ainda confirma o webhook com sucesso.
      if (err?.code !== 'already-exists') {
        throw err;
      }
    }
  }

  return txResult;
}

// 0. Sincronizar perks vitalícios no servidor (sem expor e-mail no front-end)
exports.syncAccountPerks = onCall({ cors: true, invoker: 'public' }, async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Faça login com Google primeiro.');
  }
  const email = String(request.auth.token?.email || '').trim().toLowerCase();
  const emailVerified = request.auth.token?.email_verified !== false;
  const allowlist = getLifetimeVipEmails();

  if (!emailVerified || !email || !allowlist.includes(email)) {
    return { isLifetimeVip: false };
  }

  const uid = request.auth.uid;
  const userRef = db.collection('users').doc(uid);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const data = snap.exists ? snap.data() : {};
    const existingSup = data.supporter || {};
    tx.set(
      userRef,
      {
        supporter: {
          active: true,
          since: existingSup.since || '2026-11-19T00:00:00.000Z',
          lastClaimMonth: existingSup.lastClaimMonth || null,
        },
        unlockedCats: FieldValue.arrayUnion('cat_mochi', 'cat_dino', 'cat_chicken'),
        unlockedPets: FieldValue.arrayUnion('pet_chicks'),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  });

  return { isLifetimeVip: true };
});

// 1. Criar preferência de pagamento no Mercado Pago (PIX / Cartão em R$)
exports.createMercadoPagoPreference = onCall({ cors: true, invoker: 'public' }, async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Faça login com Google antes de comprar.');
  }
  const productId = request.data?.productId;
  const product = PRODUCTS[productId];
  if (!product) {
    throw new HttpsError('invalid-argument', 'Produto inválido.');
  }

  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) {
    throw new HttpsError('failed-precondition', 'MERCADOPAGO_ACCESS_TOKEN não configurado em functions/.env.');
  }

  const res = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      items: [
        {
          id: productId,
          title: `PurrModoro — ${productId}`,
          quantity: 1,
          currency_id: 'BRL',
          unit_price: product.priceBRL,
        },
      ],
      metadata: {
        uid: request.auth.uid,
        productId,
      },
      external_reference: `${request.auth.uid}:${productId}`,
      notification_url: 'https://us-central1-purrrmodoro.cloudfunctions.net/paymentWebhook',
      back_urls: {
        success: 'https://purrrmodoro.web.app/?payment=success',
        pending: 'https://purrrmodoro.web.app/?payment=pending',
        failure: 'https://purrrmodoro.web.app/?payment=failure',
      },
      auto_return: 'approved',
    }),
  });

  const payload = await res.json();
  if (!res.ok) {
    throw new HttpsError('internal', payload?.message || 'Erro ao criar checkout Mercado Pago.');
  }
  return { checkoutUrl: payload.init_point, id: payload.id };
});

// 2. Criar sessão de checkout no Stripe (US$ Global — futuro internacional)
exports.createStripeCheckoutSession = onCall({ cors: true, invoker: 'public' }, async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Please sign in with Google first.');
  }
  const productId = request.data?.productId;
  const product = PRODUCTS[productId];
  if (!product) {
    throw new HttpsError('invalid-argument', 'Invalid productId.');
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    throw new HttpsError('failed-precondition', 'STRIPE_SECRET_KEY não configurado em functions/.env.');
  }

  const params = new URLSearchParams({
    mode: product.type === 'supporter' ? 'subscription' : 'payment',
    success_url: 'https://purrrmodoro.web.app/?payment=success',
    cancel_url: 'https://purrrmodoro.web.app/?payment=cancel',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(product.priceUSD),
    'line_items[0][price_data][product_data][name]': `PurrModoro ${productId}`,
    'metadata[uid]': request.auth.uid,
    'metadata[productId]': productId,
  });
  if (product.type === 'supporter') {
    params.set('line_items[0][price_data][recurring][interval]', 'month');
  }

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new HttpsError('internal', payload?.error?.message || 'Stripe checkout error.');
  }
  return { checkoutUrl: payload.url, id: payload.id };
});

// 3. Resgatar brinde mensal do clube "Adote um Dev" (+500 moedas + 1/24 drop secreto)
exports.claimMonthlySupporterDrop = onCall({ cors: true, invoker: 'public' }, async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Usuário não autenticado.');
  }
  return grantSupporterDropTx(request.auth.uid);
});

// 4. Webhook autenticado de confirmação (Stripe / Mercado Pago)
exports.paymentWebhook = onRequest({ cors: false, invoker: 'public' }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method-not-allowed' });
    return;
  }

  try {
    // Ramo A: Stripe (exige assinatura HMAC validada em req.rawBody)
    const stripeSig = req.headers['stripe-signature'];
    if (stripeSig) {
      const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
      if (!stripeWebhookSecret) {
        console.error('STRIPE_WEBHOOK_SECRET não configurado.');
        res.status(500).json({ error: 'webhook-not-configured' });
        return;
      }

      if (!verifyStripeSignature(req.rawBody, stripeSig, stripeWebhookSecret)) {
        res.status(400).json({ error: 'invalid-stripe-signature' });
        return;
      }

      const event = req.body || {};
      if (event.type === 'checkout.session.completed') {
        const session = event.data?.object || {};
        const uid = session.metadata?.uid || null;
        const productId = session.metadata?.productId || null;
        if (session.payment_status !== 'paid' || !uid || !PRODUCTS[productId] || !session.id) {
          res.status(200).json({ ignored: true });
          return;
        }
        const result = await fulfillPurchaseAtomic({
          purchaseDocId: `stripe_${session.id}`,
          uid,
          productId,
          provider: 'stripe',
        });
        res.status(200).json({ ok: true, ...result });
        return;
      }

      if (event.type === 'customer.subscription.deleted') {
        const sub = event.data?.object || {};
        const uid = sub.metadata?.uid || null;
        if (uid) {
          await db.collection('users').doc(uid).set(
            {
              supporter: { active: false },
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        }
        res.status(200).json({ ok: true });
        return;
      }

      res.status(200).json({ ignored: true });
      return;
    }

    // Ramo B: Mercado Pago (sempre consulta API oficial; nunca confia no req.body)
    const mpEventType = String(req.body?.type || req.body?.topic || req.query?.type || req.query?.topic || '');
    const mpPaymentId = String(req.body?.data?.id || req.query?.['data.id'] || '').trim();
    if ((mpEventType === 'payment' || mpPaymentId) && mpPaymentId) {
      if (!/^[a-zA-Z0-9_-]+$/.test(mpPaymentId)) {
        res.status(400).json({ error: 'invalid-payment-id' });
        return;
      }

      const mpWebhookSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
      if (mpWebhookSecret && !verifyMercadoPagoSignature(req, mpPaymentId, mpWebhookSecret)) {
        res.status(401).json({ error: 'invalid-mp-signature' });
        return;
      }

      const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
      if (!mpToken) {
        console.error('MERCADOPAGO_ACCESS_TOKEN não configurado.');
        res.status(500).json({ error: 'mp-not-configured' });
        return;
      }

      const mpResp = await fetch(
        `https://api.mercadopago.com/v1/payments/${encodeURIComponent(mpPaymentId)}`,
        {
          headers: { Authorization: `Bearer ${mpToken}` },
        }
      );
      if (!mpResp.ok) {
        res.status(200).json({ ignored: true });
        return;
      }

      const mpData = await mpResp.json();
      const status = mpData.status;
      let uid = mpData.metadata?.uid || null;
      let productId = mpData.metadata?.productId || mpData.metadata?.product_id || null;
      if ((!uid || !productId) && typeof mpData.external_reference === 'string' && mpData.external_reference.includes(':')) {
        const [refUid, refProd] = mpData.external_reference.split(':');
        uid = uid || refUid;
        productId = productId || refProd;
      }

      const product = PRODUCTS[productId];
      const amount = Number(mpData.transaction_amount);
      if (
        status !== 'approved' ||
        !uid ||
        !product ||
        !Number.isFinite(amount) ||
        amount < product.priceBRL - 0.01
      ) {
        res.status(200).json({ ignored: true });
        return;
      }

      const result = await fulfillPurchaseAtomic({
        purchaseDocId: `mp_${mpPaymentId}`,
        uid,
        productId,
        provider: 'mercadopago',
      });
      res.status(200).json({ ok: true, ...result });
      return;
    }

    res.status(200).json({ ignored: true });
  } catch (err) {
    console.error('paymentWebhook error:', err);
    res.status(500).json({ error: 'internal' });
  }
});
