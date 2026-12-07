const cron = require('node-cron');
const { Donation, Request } = require('../models');
const { notify } = require('../services/notify');

const sysEntry = (status, note) => ({ status, at: new Date(), byName: 'System', byRole: 'system', note });

// Mark available listings past their use-by time as expired; close their pending requests.
async function expireDonations(now = new Date()) {
  const due = await Donation.find({ status: 'available', availableUntil: { $lte: now } }).select('_id donorId foodName');
  if (!due.length) return 0;
  const ids = due.map((d) => d._id);
  await Donation.updateMany(
    { _id: { $in: ids }, status: 'available' },
    { $set: { status: 'expired' }, $push: { statusHistory: sysEntry('expired', 'Use-by time passed') } },
  );
  const pending = await Request.find({ donationId: { $in: ids }, status: 'pending' }).select('recipientId');
  await Request.updateMany(
    { donationId: { $in: ids }, status: 'pending' },
    {
      $set: { status: 'rejected', decisionReason: 'The listing expired' },
      $push: { statusHistory: sysEntry('rejected', 'The listing expired') },
    },
  );
  for (const d of due) {
    await notify(d.donorId, {
      title: 'Listing expired',
      message: `"${d.foodName}" passed its use-by time and was marked expired.`,
      type: 'donation',
      link: `/donor/donations/${d._id}`,
    });
  }
  await notify(
    pending.map((p) => p.recipientId),
    { title: 'Listing expired', message: 'A listing you requested expired before approval.', type: 'request', link: '/recipient/requests' },
  );
  return due.length;
}

function startExpiryJob() {
  const run = () =>
    expireDonations()
      .then((n) => n && console.log(`[cron] expired ${n} donation(s)`))
      .catch((err) => console.error('[cron] expiry failed:', err.message));
  run();
  return cron.schedule('*/5 * * * *', run);
}

module.exports = { expireDonations, startExpiryJob };
