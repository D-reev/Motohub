import { 
  getFirestore, 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  doc, 
  getDoc,
  updateDoc,
  runTransaction 
} from 'firebase/firestore';

const db = getFirestore();

/**
 * Save a change to the request history
 */
export const saveRequestChange = async (requestId, changeData) => {
  try {
    const historyRef = collection(db, 'requestHistory');
    const historyEntry = {
      requestId,
      timestamp: new Date(),
      ...changeData,
      isUndone: false
    };
    
    const docRef = await addDoc(historyRef, historyEntry);
    
    // Also update the request's isModified flag and lastModified timestamp
    const requestRef = doc(db, 'partRequests', requestId);
    await updateDoc(requestRef, {
      isModified: true,
      lastModified: new Date()
    });
    
    return docRef.id;
  } catch (error) {
    console.error('Error saving request change:', error);
    throw error;
  }
};

/**
 * Get the full history of changes for a request
 */
export const getRequestHistory = async (requestId) => {
  try {
    const historyRef = collection(db, 'requestHistory');
    const q = query(
      historyRef,
      where('requestId', '==', requestId),
      orderBy('timestamp', 'desc')
    );
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error('Error getting request history:', error);
    throw error;
  }
};

/**
 * Undo a specific change (only for pending requests)
 */
export const undoRequestChange = async (requestId, changeId) => {
  try {
    const requestRef = doc(db, 'partRequests', requestId);
    const requestSnap = await getDoc(requestRef);
    
    if (!requestSnap.exists()) {
      throw new Error('Request not found');
    }
    
    const requestData = requestSnap.data();
    
    // Can only undo changes on pending requests
    if (requestData.status !== 'pending') {
      throw new Error('Can only undo changes on pending requests');
    }
    
    // Get the change record
    const changeRef = doc(db, 'requestHistory', changeId);
    const changeSnap = await getDoc(changeRef);
    
    if (!changeSnap.exists()) {
      throw new Error('Change record not found');
    }
    
    const changeData = changeSnap.data();
    
    // Already undone?
    if (changeData.isUndone) {
      throw new Error('This change has already been undone');
    }
    
    // Use transaction to ensure atomicity
    await runTransaction(db, async (transaction) => {
      // Restore the old data
      const updates = {};
      
      if (changeData.oldData) {
        // Restore parts if they were changed
        if (changeData.oldData.parts) {
          updates.parts = changeData.oldData.parts;
        }
        
        // Restore notes if they were changed
        if (changeData.oldData.notes !== undefined) {
          updates.notes = changeData.oldData.notes;
        }
        
        // Restore other fields
        Object.keys(changeData.oldData).forEach(key => {
          if (key !== 'parts' && key !== 'notes') {
            updates[key] = changeData.oldData[key];
          }
        });
      }
      
      // Update the request
      transaction.update(requestRef, {
        ...updates,
        lastModified: new Date()
      });
      
      // Mark the change as undone
      transaction.update(changeRef, {
        isUndone: true,
        undoneAt: new Date()
      });
      
      // Add an undo entry to history
      const historyRef = collection(db, 'requestHistory');
      const undoEntry = {
        requestId,
        timestamp: new Date(),
        actionType: 'undo',
        userName: changeData.userName,
        userId: changeData.userId,
        reason: `Undid change made on ${changeData.timestamp.toDate?.().toLocaleString() || 'unknown date'}`,
        changes: changeData.changes,
        isUndone: false
      };
      transaction.set(doc(historyRef), undoEntry);
    });
    
    return true;
  } catch (error) {
    console.error('Error undoing change:', error);
    throw error;
  }
};

/**
 * Calculate differences between old and new parts arrays
 */
export const calculatePartsChanges = (oldParts = [], newParts = []) => {
  const changes = {
    added: [],
    removed: [],
    modified: []
  };
  
  // Create maps for easier comparison
  const oldPartsMap = new Map(oldParts.map(p => [p.name?.toLowerCase(), p]));
  const newPartsMap = new Map(newParts.map(p => [p.name?.toLowerCase(), p]));
  
  // Find removed parts
  oldParts.forEach(oldPart => {
    const key = oldPart.name?.toLowerCase();
    if (!newPartsMap.has(key)) {
      changes.removed.push(oldPart);
    }
  });
  
  // Find added and modified parts
  newParts.forEach(newPart => {
    const key = newPart.name?.toLowerCase();
    const oldPart = oldPartsMap.get(key);
    
    if (!oldPart) {
      changes.added.push(newPart);
    } else if (oldPart.quantity !== newPart.quantity) {
      changes.modified.push({
        name: newPart.name,
        from: oldPart.quantity,
        to: newPart.quantity
      });
    }
  });
  
  return changes;
};

/**
 * Track request creation
 */
export const trackRequestCreation = async (requestId, createdBy, createdByName, requestData) => {
  try {
    await saveRequestChange(requestId, {
      actionType: 'create',
      userId: createdBy,
      userName: createdByName,
      reason: 'Initial request creation',
      oldData: null,
      newData: requestData,
      changes: {}
    });
  } catch (error) {
    console.error('Error tracking request creation:', error);
    // Don't throw - logging should not break the main flow
  }
};

/**
 * Track request edit
 */
export const trackRequestEdit = async (requestId, editedBy, editedByName, oldData, newData, reason) => {
  try {
    const changes = {};
    
    // Compare parts
    if (JSON.stringify(oldData.parts) !== JSON.stringify(newData.parts)) {
      changes.parts = calculatePartsChanges(oldData.parts, newData.parts);
    }
    
    // Compare notes
    if (oldData.notes !== newData.notes) {
      changes.notes = {
        from: oldData.notes || null,
        to: newData.notes || null
      };
    }
    
    // Track other simple field changes
    ['status', 'mechanicName', 'customerName'].forEach(field => {
      if (oldData[field] !== newData[field]) {
        changes[field] = {
          from: oldData[field] || null,
          to: newData[field] || null
        };
      }
    });
    
    await saveRequestChange(requestId, {
      actionType: 'edit',
      userId: editedBy,
      userName: editedByName,
      reason: reason || 'Request modified',
      oldData,
      newData,
      changes
    });
  } catch (error) {
    console.error('Error tracking request edit:', error);
    // Don't throw - logging should not break the main flow
  }
};

/**
 * Track request approval
 */
export const trackRequestApproval = async (requestId, approvedBy, approvedByName) => {
  try {
    await saveRequestChange(requestId, {
      actionType: 'approve',
      userId: approvedBy,
      userName: approvedByName,
      reason: 'Request approved',
      changes: {
        status: {
          from: 'pending',
          to: 'approved'
        }
      }
    });
  } catch (error) {
    console.error('Error tracking request approval:', error);
  }
};

/**
 * Track request rejection
 */
export const trackRequestRejection = async (requestId, rejectedBy, rejectedByName, reason) => {
  try {
    await saveRequestChange(requestId, {
      actionType: 'reject',
      userId: rejectedBy,
      userName: rejectedByName,
      reason: reason || 'Request rejected',
      changes: {
        status: {
          from: 'pending',
          to: 'rejected'
        }
      }
    });
  } catch (error) {
    console.error('Error tracking request rejection:', error);
  }
};

/**
 * Track request refund
 */
export const trackRequestRefund = async (requestId, refundedBy, refundedByName, reason) => {
  try {
    await saveRequestChange(requestId, {
      actionType: 'refund',
      userId: refundedBy,
      userName: refundedByName,
      reason: reason || 'Request refunded',
      changes: {
        status: {
          from: 'approved',
          to: 'refunded'
        }
      }
    });
  } catch (error) {
    console.error('Error tracking request refund:', error);
  }
};
