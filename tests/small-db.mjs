/* A transaction for the small databases of the Google Sheet's tests. now(ref): what the database holds of a card at that moment.
   What is written goes out at its end, as in Firestore. */
export const transactions = now => ({
  async runTransaction(run) {
    const out = [];
    await run({
      async get(ref) {
        const card = await now(ref);
        return { exists: !!card, data: () => JSON.parse(JSON.stringify(card)) };
      },
      update(ref, change) { out.push([ref, change]); }
    });
    for (const [ref, change] of out) await ref.update(change);
  }
});
/* The database has the card as the Sheet part is told of it: keep(card) hears it. */
export const told = (page, keep) => ['sheetSyncNew', 'sheetSyncEdit'].forEach(name => {
  const real = page[name];
  page[name] = (who, id, card, ...more) => { keep(card); return real(who, id, card, ...more); };
});
