
// prefinal

'use client'; // IMPORTANT: This file now contains client-side logic

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  where,
  deleteDoc,
  addDoc,
  DocumentData,
  updateDoc,
} from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { isDisplayable } from './moderation';
import { initializeFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';

// This function now returns a client-side firestore instance
function getDb() {
  return initializeFirebase().firestore;
}

export type Message = {
  id: string;
  content: string;
  recipient: string;
  timestamp: any; // Can be Date, or Firebase Timestamp
  senderId?: string;
  photo?: string; // data URL for the image
  spotifyTrackId?: string;
  openTimestamp?: any;
};

export type Recipient = {
  name: string;
  messageCount: number;
  lastMessageTimestamp: any;
};

export type Feedback = {
  id: string;
  content: string;
  type: string;
  timestamp: any;
  senderId?: string;
};

export type Review = {
    id: string;
    rating: number;
    content: string;
    senderId: string;
    senderName: string;
    timestamp: any;
};

import { READ_LIMIT } from './read-limits';
export { READ_LIMIT };

// This function is now designed to be called from the client
export async function addMessage(
  content: string,
  recipient: string,
  senderId?: string, // senderId is now optional for anonymous users
  photo?: string,
  spotifyTrackId?: string,
  openTimestamp?: Date,
): Promise<string> {
  const db = getDb();
  const recipientId = recipient.toLowerCase().trim();
  const messageId = uuidv4();
  
  const messageDocRef = doc(db, 'public_messages', messageId);

  const messageData: Message = {
    id: messageId,
    content,
    recipient: recipientId,
    timestamp: serverTimestamp(),
  };

  // Only add senderId if the user is not anonymous
  if (senderId) {
    messageData.senderId = senderId;
  }

  if (photo) {
    messageData.photo = photo;
  }

  if (spotifyTrackId) {
    messageData.spotifyTrackId = spotifyTrackId;
  }
  
  if (openTimestamp) {
    messageData.openTimestamp = openTimestamp;
  }


  try {
    // CRITICAL FIX: No more transaction. Just set the message document directly.
    // This avoids the permission error caused by trying to write to the 'recipients' collection.
    await setDoc(messageDocRef, messageData);
    return messageId;
  } catch (error) {
     // Emit a contextual error for the UI to catch
     errorEmitter.emit(
      'permission-error',
      new FirestorePermissionError({
        path: messageDocRef.path,
        operation: 'create',
        requestResourceData: messageData,
      })
    );
    // Reject the promise with the original error
    throw error;
  }
}

// These functions are now intended for client-side usage.
export async function getMessagesForRecipient(
  recipient: string
): Promise<Message[]> {
  const db = getDb();
  // Removed orderBy from the query to avoid needing a composite index.
  const q = query(
    collection(db, 'public_messages'),
    where('recipient', '==', recipient.toLowerCase().trim()),
    // Was unbounded: a name with 500 messages cost 500 reads every time
    // anyone opened it.
    limit(READ_LIMIT.bottleMessages)
  );
  const querySnapshot = await getDocs(q);
  const messages: Message[] = [];
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    const timestamp = data.timestamp as Timestamp;
    messages.push({
      id: doc.id,
      content: data.content,
      recipient: data.recipient,
      timestamp: timestamp?.toDate(),
      photo: data.photo,
      spotifyTrackId: data.spotifyTrackId,
      openTimestamp: data.openTimestamp,
    });
  });

  // Hide anything that fails the profanity filter.
  //
  // Screening also happens before a message is written, so this only catches
  // messages written before the filter existed, or written by something that
  // bypassed the form. Hidden rather than deleted on purpose: a false positive
  // that hides a letter is a bug that can be reported and fixed, while one that
  // deletes a letter has destroyed something a person wrote, permanently.
  const visible = messages.filter(isDisplayable);

  // Perform the sorting on the client-side.
  visible.sort((a, b) => {
    const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return timeB - timeA;
  });

  return visible;
}

export async function getMessageById(id: string): Promise<Message | undefined> {
  const db = getDb();
  const docRef = doc(db, 'public_messages', id);
  const docSnap = await getDoc(docRef);

  if (docSnap.exists()) {
    const data = docSnap.data();
    const timestamp = data.timestamp as Timestamp;
    return {
      id: docSnap.id,
      content: data.content,
      recipient: data.recipient,
      timestamp: timestamp?.toDate(),
      photo: data.photo,
      spotifyTrackId: data.spotifyTrackId,
      openTimestamp: data.openTimestamp,
    };
  } else {
    return undefined;
  }
}

export async function getMessagesPaginated(
  pageSize: number,
  lastDoc?: DocumentData | null,
  searchTerm?: string
): Promise<{ messages: Message[]; lastVisible: DocumentData | null }> {
  const db = getDb();
  const messagesRef = collection(db, 'public_messages');
  let q;

  if (searchTerm) {
    const lowercasedTerm = searchTerm.toLowerCase();
    // Simplified query for searching: filter only.
    q = query(
      messagesRef,
      where('recipient', '>=', lowercasedTerm),
      where('recipient', '<=', lowercasedTerm + '\uf8ff'),
      limit(pageSize)
    );
    if (lastDoc) {
      q = query(q, startAfter(lastDoc));
    }
  } else {
    // Original query for browsing, with ordering.
    q = query(messagesRef, orderBy('timestamp', 'desc'), limit(pageSize));
    if (lastDoc) {
      q = query(q, startAfter(lastDoc));
    }
  }

  const querySnapshot = await getDocs(q);

  const messages = querySnapshot.docs.map((doc) => {
    const data = doc.data();
    const timestamp = data.timestamp as Timestamp;
    return {
      id: doc.id,
      content: data.content,
      recipient: data.recipient,
      timestamp: timestamp?.toDate(),
      photo: data.photo,
      spotifyTrackId: data.spotifyTrackId,
    } as Message;
  });

  // If searching, sort results on the client-side
  if (searchTerm) {
    messages.sort((a, b) => (b.timestamp?.getTime() || 0) - (a.timestamp?.getTime() || 0));
  }

  const newLastVisible = querySnapshot.docs[querySnapshot.docs.length - 1] || null;

  return { messages, lastVisible: newLastVisible };
}


/**
 * Admin filter: one bounded Firestore read that the admin page then narrows
 * further in the browser.
 *
 * With a name prefix, Firestore selects by recipient (the cheap, precise part
 * of "starts with e") and the date range is applied to the result. Without
 * one, Firestore selects by date range, newest first. Doing both server-side
 * would put range filters on two fields, which needs a composite index.
 *
 * Every document returned is a billed read, so this is capped at
 * READ_LIMIT.adminFilter; `truncated` tells the page when the cap was hit so it
 * can ask for a narrower filter.
 */
export async function getMessagesForAdminFilter({
  prefix,
  from,
  to,
}: {
  prefix?: string;
  from?: Date;
  to?: Date;
}): Promise<{ messages: Message[]; truncated: boolean }> {
  const db = getDb();
  const max = READ_LIMIT.adminFilter;
  const messagesRef = collection(db, 'public_messages');

  const q = prefix
    ? query(
        messagesRef,
        where('recipient', '>=', prefix),
        where('recipient', '<=', prefix + ''),
        limit(max)
      )
    : query(
        messagesRef,
        ...(from ? [where('timestamp', '>=', Timestamp.fromDate(from))] : []),
        ...(to ? [where('timestamp', '<=', Timestamp.fromDate(to))] : []),
        orderBy('timestamp', 'desc'),
        limit(max)
      );

  const snapshot = await getDocs(q);

  const messages = snapshot.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      content: data.content,
      recipient: data.recipient,
      timestamp: (data.timestamp as Timestamp | undefined)?.toDate(),
      photo: data.photo,
      spotifyTrackId: data.spotifyTrackId,
    } as Message;
  });

  const inRange = prefix
    ? messages.filter((m) => {
        const t = m.timestamp instanceof Date ? m.timestamp.getTime() : null;
        if (from && (t === null || t < from.getTime())) return false;
        if (to && (t === null || t > to.getTime())) return false;
        return true;
      })
    : messages;

  inRange.sort(
    (a, b) =>
      ((b.timestamp as Date | undefined)?.getTime() ?? 0) -
      ((a.timestamp as Date | undefined)?.getTime() ?? 0)
  );

  return { messages: inRange, truncated: snapshot.size >= max };
}

export async function getRecipientsByFallback(searchTerm?: string): Promise<Recipient[]> {
  const db = getDb();
  let messagesQuery;

  if (searchTerm) {
    const lowercasedTerm = searchTerm.toLowerCase();
    // Query for recipients starting with the search term.
    messagesQuery = query(
      collection(db, 'public_messages'),
      where('recipient', '>=', lowercasedTerm),
      where('recipient', '<=', lowercasedTerm + '\uf8ff'),
      // Was unbounded: typing a single common letter scanned every recipient
      // beginning with it, on every keystroke after the debounce.
      limit(READ_LIMIT.recipientSearch)
    );
  } else {
    // Default browse view. Every uncached visitor costs this many reads, so it
    // is the single biggest consumer in the app.
    messagesQuery = query(
      collection(db, 'public_messages'),
      orderBy('timestamp', 'desc'),
      limit(READ_LIMIT.browseScan)
    );
  }
  
  const querySnapshot = await getDocs(messagesQuery);

  const recipientMap = new Map<string, { count: number; latestTimestamp: any }>();

  querySnapshot.forEach((doc) => {
    const data = doc.data();
    const recipientName = data.recipient; // Already lowercase
    const timestamp = data.timestamp;

    // A recipient name is the one piece of user-written text rendered on the
    // public browse page, so an unscreened one is profanity on the front page.
    if (!isDisplayable({ recipient: recipientName })) return;

    const current = recipientMap.get(recipientName) || { count: 0, latestTimestamp: new Date(0) };
    
    let currentTimestamp = new Date(0);
    if(timestamp && typeof timestamp.toDate === 'function') {
        currentTimestamp = timestamp.toDate();
    }
    
    let latestTimestamp = current.latestTimestamp;
    if (current.latestTimestamp && typeof current.latestTimestamp.toDate === 'function') {
        latestTimestamp = current.latestTimestamp.toDate();
    }

    recipientMap.set(recipientName, {
      count: current.count + 1,
      latestTimestamp: currentTimestamp > latestTimestamp ? data.timestamp : current.latestTimestamp,
    });
  });

  const recipients: Recipient[] = Array.from(recipientMap.entries()).map(([name, data]) => ({
    name,
    messageCount: data.count,
    // Was `data.lastMessageTimestamp`, a key this map never had — the accumulator
    // above stores `latestTimestamp`. Every recipient therefore came back with
    // an undefined timestamp and the sort below compared 0 against 0, so the
    // browse page was ordered arbitrarily rather than by most recent message.
    lastMessageTimestamp: data.latestTimestamp,
  }));

  recipients.sort((a, b) => {
    const timeA = a.lastMessageTimestamp?.toDate ? a.lastMessageTimestamp.toDate().getTime() : 0;
    const timeB = b.lastMessageTimestamp?.toDate ? b.lastMessageTimestamp.toDate().getTime() : 0;
    return timeB - timeA;
  });
  
  return recipients;
}


// Kept for potential future use or if the backend function is ever implemented,
// but it is no longer used by the RecipientContext.
export async function getRecipients(
  batchSize: number = 8,
  lastVisible?: Document | null
): Promise<{ recipients: Recipient[]; lastVisible: Document | null }> {
  const db = getDb();
  
  let q;
  if (lastVisible) {
      q = query(
          collection(db, "recipients"),
          orderBy("lastMessageTimestamp", "desc"),
          startAfter(lastVisible),
          limit(batchSize)
      );
  } else {
      q = query(
          collection(db, "recipients"),
          orderBy("lastMessageTimestamp", "desc"),
          limit(batchSize)
      );
  }

  const querySnapshot = await getDocs(q);
  
  const recipients: Recipient[] = [];
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    recipients.push({
      name: data.name,
      messageCount: data.messageCount,
      lastMessageTimestamp: data.lastMessageTimestamp,
    });
  });
  
  const newLastVisible = querySnapshot.docs[querySnapshot.docs.length - 1] || null;

  return { recipients, lastVisible: newLastVisible as DocumentData | null };
}

export async function deleteMessage(id: string): Promise<void> {
    const db = getDb();
    const docRef = doc(db, 'public_messages', id);
    try {
        await deleteDoc(docRef);
    } catch(e) {
        errorEmitter.emit(
            'permission-error',
            new FirestorePermissionError({
              path: docRef.path,
              operation: 'delete',
            })
          );
        throw e;
    }
}

export async function editMessage(id: string, newContent: string): Promise<boolean> {
    const db = getDb();
    const docRef = doc(db, 'public_messages', id);
    try {
        await updateDoc(docRef, {
            content: newContent
        });
        return true;
    } catch(e) {
        errorEmitter.emit(
            'permission-error',
            new FirestorePermissionError({
                path: docRef.path,
                operation: 'update',
                requestResourceData: { content: newContent }
            })
        );
        console.error(e); // Added for debugging
        return false;
    }
}

export async function getMessagesForUser(userId: string): Promise<Message[]> {
    const db = getDb();
    const messagesRef = collection(db, 'public_messages');
    
    // This query no longer needs a composite index.
    const q = query(
        messagesRef,
        where('senderId', '==', userId),
        // Was unbounded — a prolific sender's history cost one read per message
        // they had ever sent, on every visit to the page.
        limit(READ_LIMIT.userMessages),
    );

    const querySnapshot = await getDocs(q);

    const messages: Message[] = [];
    
    querySnapshot.forEach((doc) => {
        const data = doc.data();
        const timestamp = (data.timestamp as Timestamp)?.toDate();
        
        messages.push({
            id: doc.id,
            content: data.content,
            recipient: data.recipient,
            timestamp: timestamp,
            photo: data.photo,
            senderId: data.senderId,
            spotifyTrackId: data.spotifyTrackId,
        });
    });
    
    // Sort on the client side after fetching
    messages.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    return messages;
}


export async function addFeedback(content: string, type: string, senderId?: string): Promise<string> {
    const db = getDb();
    const feedbackCollection = collection(db, 'feedback');
    const feedbackData: Omit<Feedback, 'id' | 'timestamp'> & { senderId?: string, timestamp: any } = {
        content,
        type,
        timestamp: serverTimestamp(),
        senderId: senderId,
    };

    return new Promise((resolve, reject) => {
        addDoc(feedbackCollection, feedbackData).then(docRef => {
            resolve(docRef.id);
        }).catch(error => {
            errorEmitter.emit(
                'permission-error',
                new FirestorePermissionError({
                    path: 'feedback',
                    operation: 'create',
                    requestResourceData: feedbackData,
                })
            );
            reject(error);
        });
    });
}

export async function getFeedback(): Promise<Feedback[]> {
    const db = getDb();
    const q = query(collection(db, 'feedback'), orderBy('timestamp', 'desc'), limit(READ_LIMIT.feedback));
    const querySnapshot = await getDocs(q);
    const feedbackList: Feedback[] = [];
    querySnapshot.forEach((doc) => {
        const data = doc.data();
        const timestamp = data.timestamp as Timestamp;
        feedbackList.push({
            id: doc.id,
            content: data.content,
            type: data.type,
            timestamp: timestamp?.toDate(),
            senderId: data.senderId
        });
    });
    return feedbackList;
}



export async function addReview(rating: number, content: string, senderId: string, senderName: string): Promise<string> {
    const db = getDb();
    const reviewId = uuidv4();
    const reviewDocRef = doc(db, 'reviews', reviewId);
    
    const reviewData = {
        id: reviewId,
        rating,
        content,
        senderId,
        senderName,
        timestamp: serverTimestamp(),
    };

    try {
        await setDoc(reviewDocRef, reviewData);
        return reviewId;
    } catch (error) {
        errorEmitter.emit(
            'permission-error',
            new FirestorePermissionError({
                path: reviewDocRef.path,
                operation: 'create',
                requestResourceData: reviewData,
            })
        );
        throw error;
    }
}

export async function getReviews(): Promise<Review[]> {
    const db = getDb();
    const q = query(collection(db, 'reviews'), orderBy('timestamp', 'desc'), limit(READ_LIMIT.reviews));
    const querySnapshot = await getDocs(q);
    const reviews: Review[] = [];
    querySnapshot.forEach((doc) => {
        const data = doc.data();
        const timestamp = data.timestamp as Timestamp;
        reviews.push({
            id: doc.id,
            rating: data.rating,
            content: data.content,
            senderId: data.senderId,
            senderName: data.senderName,
            timestamp: timestamp?.toDate(),
        });
    });
    return reviews;
}
