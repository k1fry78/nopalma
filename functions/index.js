const functions = require('firebase-functions');
const admin = require('firebase-admin');

try {
	admin.initializeApp();
} catch (e) {
	// already initialized
}

const db = admin.firestore();

async function recomputeUserRating(userId) {
	if (!userId) return null;
	try {
		const snap = await db.collection('reviews').where('userId', '==', userId).get();
		const totalReviews = snap.size;
		let avg = 0;
		if (totalReviews > 0) {
			let sum = 0;
			snap.forEach(d => {
				const r = d.data();
				sum += Number(r.rating) || 0;
			});
			avg = sum / totalReviews;
		}
		await db.doc(`users/${userId}`).set({ rating: avg, totalReviews: totalReviews }, { merge: true });
		console.log('Recomputed rating for', userId, { avg, totalReviews });
		return { success: true, averageRating: avg, totalReviews };
	} catch (err) {
		console.error('Error recomputing user rating', err);
		return { success: false, error: err };
	}
}

exports.onReviewCreated = functions.firestore
	.document('reviews/{reviewId}')
	.onCreate(async (snap, ctx) => {
		const data = snap.data();
		if (!data) return null;
		const userId = data.userId;
		if (!userId) return null;
		return recomputeUserRating(userId);
	});

exports.onReviewDeleted = functions.firestore
	.document('reviews/{reviewId}')
	.onDelete(async (snap, ctx) => {
		const data = snap.data();
		if (!data) return null;
		const userId = data.userId;
		if (!userId) return null;
		return recomputeUserRating(userId);
	});

// callable for debugging
exports.recomputeUserRating = functions.https.onCall(async (data, ctx) => {
	if (!ctx.auth) throw new functions.https.HttpsError('unauthenticated', 'auth required');
	const userId = data.userId;
	if (!userId) throw new functions.https.HttpsError('invalid-argument', 'userId required');
	const res = await recomputeUserRating(userId);
	if (!res.success) throw new functions.https.HttpsError('internal', 'recompute failed');
	return { averageRating: res.averageRating, totalReviews: res.totalReviews };
});

// Clean up Firestore data when a Firebase Auth user is deleted
exports.onUserDeleted = functions.auth.user().onDelete(async (user) => {
	if (!user || !user.uid) return null;
	const uid = user.uid;
	console.log('🗑️ onUserDeleted triggered for', uid);

	try {
		// Delete user document
		await db.doc(`users/${uid}`).delete().catch(err => {
			console.warn('⚠️ Failed to delete users/{uid} doc:', err.message || err);
		});

		// Delete reviews where user is target
		const reviewsSnap = await db.collection('reviews').where('userId', '==', uid).get();
		const delReviewPromises = reviewsSnap.docs.map(d => d.ref.delete().catch(e => console.warn('⚠️ del review err', e)));
		await Promise.all(delReviewPromises);

		// Delete publications by user
		const pubsSnap = await db.collection('publications').where('userId', '==', uid).get();
		const delPubPromises = pubsSnap.docs.map(d => d.ref.delete().catch(e => console.warn('⚠️ del pub err', e)));
		await Promise.all(delPubPromises);

		// Delete conversations where participant
		const convSnap = await db.collection('conversations').where('participants', 'array-contains', uid).get();
		const delConvPromises = [];
		for (const docSnap of convSnap.docs) {
			// delete messages inside the conversation
			const convId = docSnap.id;
			const msgsSnap = await db.collection('messages').where('conversationId', '==', convId).get();
			const delMsgPromises = msgsSnap.docs.map(m => m.ref.delete().catch(e => console.warn('⚠️ del msg err', e)));
			delConvPromises.push(...delMsgPromises);
			// delete conversation doc
			delConvPromises.push(docSnap.ref.delete().catch(e => console.warn('⚠️ del conv err', e)));
		}
		await Promise.all(delConvPromises);

		console.log('🗑️ Cleanup completed for', uid);
		return null;
	} catch (err) {
		console.error('❌ onUserDeleted error:', err);
		return null;
	}
});

// Suppression automatique des publications de plus de 30 jours (et conversations/messages liés)
exports.deleteOldPublications = functions.pubsub.schedule('every 24 hours').onRun(async (context) => {
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000; // 30 jours en ms
  const oldPubs = await db.collection('publications')
    .where('createdAt', '<', new Date(cutoff))
    .get();

  for (const docSnap of oldPubs.docs) {
    const pubId = docSnap.id;
    const pubData = docSnap.data();
    const userId = pubData.userId;

    // Supprimer les conversations liées à cette publication
    const convs = await db.collection('conversations').where('publicationId', '==', pubId).get();
    for (const conv of convs.docs) {
      // Supprimer les messages liés à chaque conversation
      const msgs = await db.collection('messages').where('conversationId', '==', conv.id).get();
      for (const msg of msgs.docs) {
        await msg.ref.delete();
      }
      await conv.ref.delete();
    }

    // Supprimer la publication elle-même
    await docSnap.ref.delete();

    // Décrémenter le compteur totalPublications si la publication appartient à un utilisateur
    if (userId) {
      const userRef = db.collection('users').doc(userId);
      await userRef.update({
        totalPublications: admin.firestore.FieldValue.increment(-1)
      });
    }
  }

  return null;
});

