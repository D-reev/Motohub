import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { getFirestore, collection, getDocs, updateDoc, doc, query, orderBy, getDoc, runTransaction } from 'firebase/firestore';
import { SearchOutlined, FilterOutlined, InfoCircleOutlined, MoreOutlined, PlusOutlined, CheckOutlined, CloseOutlined, EditOutlined, HistoryOutlined } from '@ant-design/icons';
import { Input, Button, Avatar, Dropdown, Menu, Modal, message, App, ConfigProvider } from 'antd';
import { ChevronDown, Car, Package } from 'lucide-react';
import AdminSidebar from '../components/AdminSidebar';
import SuperAdminSidebar from '../components/SuperAdminSidebar';
import NavigationBar from '../components/NavigationBar';
import ProfileModal from '../components/modals/ProfileModal';
import RequestHistoryModal from '../components/modals/RequestHistoryModal';
import AdminEditRequestModal from '../components/modals/AdminEditRequestModal';
import RefundRequestModal from '../components/modals/RefundRequestModal';
import Loading from '../components/Loading';
import { logHelpers } from '../utils/logger';
import { notifyRequestStatusChange } from '../utils/auth';
import { trackRequestApproval, trackRequestRejection, trackRequestRefund } from '../utils/requestHistory';
import '../css/AdminRequest.css';

function AdminRequestsContent() {
  const { message: messageApi } = App.useApp();
  const { sidebarOpen } = useSidebar();
  const [profileOpen, setProfileOpen] = useState(false);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [expandedMobileCards, setExpandedMobileCards] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [laborCost, setLaborCost] = useState(0);
  const { user } = useAuth();
  const db = getFirestore();

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const requestsRef = collection(db, 'partRequests');
      const snapshot = await getDocs(requestsRef);
      
      // Fetch mechanic names for each request
      const requestsList = await Promise.all(
        snapshot.docs.map(async (docSnap) => {
          const requestData = docSnap.data();
          let mechanicName = requestData.mechanicName || 'Unknown Mechanic';
          let customerName = requestData.customerName || 'Unknown Customer';
          
          // Try to fetch mechanic details if we have mechanicId (always fetch to ensure we have the name)
          if (requestData.mechanicId) {
            try {
              const mechanicRef = doc(db, 'users', requestData.mechanicId);
              const mechanicDoc = await getDoc(mechanicRef);
              if (mechanicDoc.exists()) {
                const fetchedName = mechanicDoc.data().displayName || mechanicDoc.data().email || 'Unknown Mechanic';
                // Use fetched name if we don't have one stored, or if stored one is empty
                if (!requestData.mechanicName || (typeof requestData.mechanicName === 'string' && requestData.mechanicName.trim() === '')) {
                  mechanicName = fetchedName;
                }
              }
            } catch (error) {
              console.error('Error fetching mechanic:', error);
            }
          }
          
          // Try to fetch customer details if we have customerId (always fetch to ensure we have the name)
          if (requestData.customerId) {
            try {
              const customerRef = doc(db, 'users', requestData.customerId);
              const customerDoc = await getDoc(customerRef);
              if (customerDoc.exists()) {
                const fetchedCustomerName = customerDoc.data().displayName || customerDoc.data().email || 'Unknown Customer';
                // Use fetched name if we don't have one stored, or if stored one is empty
                if (!requestData.customerName || (typeof requestData.customerName === 'string' && requestData.customerName.trim() === '')) {
                  customerName = fetchedCustomerName;
                }
              }
            } catch (error) {
              console.error('Error fetching customer:', error);
            }
          }
          
          return {
            id: docSnap.id,
            ...requestData,
            mechanicName,
            customerName,
            carDetails: requestData.carDetails || requestData.car || null
          };
        })
      );

      // Sort by createdAt descending (newest first)
      requestsList.sort((a, b) => {
        const dateA = a.createdAt ? (a.createdAt.toDate ? a.createdAt.toDate() : new Date(a.createdAt)) : new Date(0);
        const dateB = b.createdAt ? (b.createdAt.toDate ? b.createdAt.toDate() : new Date(b.createdAt)) : new Date(0);
        return dateB - dateA;
      });

      setRequests(requestsList); // ← ADD THIS LINE
    } catch (error) {
      console.error('Error fetching requests:', error);
      messageApi.error('Failed to fetch requests. Check console for details.');
      setRequests([]); // Set empty array on error
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (requestId) => {
    try {
      const requestRef = doc(db, 'partRequests', requestId);
      const requestSnap = await getDoc(requestRef);
      const requestData = requestSnap.data();
      
      // Use transaction to ensure inventory updates are atomic
      await runTransaction(db, async (transaction) => {
        // Update request status
        transaction.update(requestRef, {
          status: 'approved',
          approvedBy: user?.displayName || user?.email,
          approvedAt: new Date().toISOString(),
          laborCost: laborCost || 0,
          serviceFee: laborCost || 0
        });

        // Deduct quantities from inventory
        if (requestData.parts && requestData.parts.length > 0) {
          const inventoryRef = collection(db, 'inventory');
          const inventorySnapshot = await getDocs(inventoryRef);
          
          // Create a map of inventory parts by name for faster lookup
          const inventoryMap = new Map();
          inventorySnapshot.docs.forEach(doc => {
            const data = doc.data();
            inventoryMap.set(data.name.toLowerCase(), { id: doc.id, ...data });
          });

          // Update inventory for each requested part
          for (const part of requestData.parts) {
            const partName = (part.name || '').toLowerCase();
            const requestedQty = part.quantity || 0;
            
            const inventoryPart = inventoryMap.get(partName);
            
            if (inventoryPart) {
              const newQuantity = (inventoryPart.quantity || 0) - requestedQty;
              
              if (newQuantity < 0) {
                throw new Error(`Insufficient inventory for ${part.name}. Available: ${inventoryPart.quantity}, Requested: ${requestedQty}`);
              }
              
              const partRef = doc(db, 'inventory', inventoryPart.id);
              transaction.update(partRef, {
                quantity: newQuantity,
                updatedAt: new Date().toISOString()
              });
            } else {
              console.warn(`Part "${part.name}" not found in inventory - skipping inventory update`);
            }
          }
        }
      });
      
      // Log the approval
      await logHelpers.approvePartsRequest(
        user.uid,
        user.displayName || user.email,
        user.role,
        requestId,
        {
          ...requestData,
          mechanicName: requestData.mechanicName || 'Unknown',
          status: 'approved'
        }
      );
      
      // Track in request history
      await trackRequestApproval(
        requestId,
        user.uid,
        user.displayName || user.email
      );
      
      // Send notification to mechanic
      if (requestData?.mechanicId) {
        await notifyRequestStatusChange(requestId, requestData.mechanicId, 'approved');
      }
      
      // Update the local state instead of fetching all data
      setRequests(prevRequests => 
        prevRequests.map(req => 
          req.id === requestId 
            ? { 
                ...req, 
                status: 'approved',
                approvedBy: user?.displayName || user?.email,
                approvedAt: new Date().toISOString(),
                laborCost: laborCost || 0,
                serviceFee: laborCost || 0
              }
            : req
        )
      );
      
      messageApi.success('Request approved successfully! Inventory has been updated.');
      setDetailsModalOpen(false);
      setSelectedRequest(null);
      setLaborCost(0);
    } catch (error) {
      console.error('Error approving request:', error);
      if (error.message.includes('Insufficient inventory')) {
        messageApi.error(error.message);
      } else {
        messageApi.error('Failed to approve request');
      }
    }
  };

  const handleReject = async (requestId) => {
    try {
      const requestRef = doc(db, 'partRequests', requestId);
      const requestSnap = await getDoc(requestRef);
      const requestData = requestSnap.data();
      
      await updateDoc(requestRef, {
        status: 'rejected',
        rejectedBy: user?.displayName || user?.email,
        rejectedAt: new Date().toISOString()
      });
      
      // Log the rejection
      await logHelpers.rejectPartsRequest(
        user.uid,
        user.displayName || user.email,
        user.role,
        requestId,
        {
          ...requestData,
          mechanicName: requestData.mechanicName || 'Unknown',
          status: 'rejected'
        },
        requestData.adminNotes || 'No reason provided'
      );
      
      // Track in request history
      await trackRequestRejection(
        requestId,
        user.uid,
        user.displayName || user.email,
        requestData.adminNotes || 'No reason provided'
      );
      
      // Send notification to mechanic
      if (requestData?.mechanicId) {
        await notifyRequestStatusChange(
          requestId, 
          requestData.mechanicId, 
          'rejected', 
          requestData.adminNotes || ''
        );
      }
      
      // Update the local state instead of fetching all data
      setRequests(prevRequests => 
        prevRequests.map(req => 
          req.id === requestId 
            ? { 
                ...req, 
                status: 'rejected',
                rejectedBy: user?.displayName || user?.email,
                rejectedAt: new Date().toISOString()
              }
            : req
        )
      );
      
      messageApi.error('Request rejected successfully!');
      setDetailsModalOpen(false);
      setSelectedRequest(null);
    } catch (error) {
      console.error('Error rejecting request:', error);
      messageApi.error('Failed to reject request');
    }
  };

  const handleRowClick = (request) => {
    setSelectedRequest(request);
    setLaborCost(request.laborCost || request.serviceFee || 0);
    setDetailsModalOpen(true);
  };

  const handleShowHistory = (request, e) => {
    if (e) e.stopPropagation();
    setSelectedRequest(request);
    setHistoryModalOpen(true);
  };

  const handleEditRequest = (request, e) => {
    if (e) e.stopPropagation();
    if (request.status !== 'pending') {
      messageApi.warning('Only pending requests can be edited');
      return;
    }
    setSelectedRequest(request);
    setEditModalOpen(true);
  };

  const handleEditSuccess = () => {
    fetchRequests();
    setEditModalOpen(false);
  };

  const handleUndoSuccess = () => {
    fetchRequests();
  };

  const handleRefund = async (reason) => {
    if (!selectedRequest) return;
    
    setRefunding(true);
    try {
      const requestRef = doc(db, 'partRequests', selectedRequest.id);
      const requestSnap = await getDoc(requestRef);
      const requestData = requestSnap.data();
      
      // Use transaction to ensure inventory updates are atomic
      await runTransaction(db, async (transaction) => {
        // Update request status to refunded
        transaction.update(requestRef, {
          status: 'refunded',
          refundedBy: user?.displayName || user?.email,
          refundedAt: new Date().toISOString(),
          refundReason: reason
        });

        // Add quantities back to inventory
        if (requestData.parts && requestData.parts.length > 0) {
          const inventoryRef = collection(db, 'inventory');
          const inventorySnapshot = await getDocs(inventoryRef);
          
          // Create a map of inventory parts by name for faster lookup
          const inventoryMap = new Map();
          inventorySnapshot.docs.forEach(doc => {
            const data = doc.data();
            inventoryMap.set(data.name.toLowerCase(), { id: doc.id, ...data });
          });

          // Restore inventory for each part
          for (const part of requestData.parts) {
            const partName = (part.name || '').toLowerCase();
            const refundedQty = part.quantity || 0;
            
            const inventoryPart = inventoryMap.get(partName);
            
            if (inventoryPart) {
              const newQuantity = (inventoryPart.quantity || 0) + refundedQty;
              
              const partRef = doc(db, 'inventory', inventoryPart.id);
              transaction.update(partRef, {
                quantity: newQuantity,
                updatedAt: new Date().toISOString()
              });
            } else {
              console.warn(`Part "${part.name}" not found in inventory - skipping inventory restoration`);
            }
          }
        }
      });
      
      // Log the refund
      await logHelpers.refundPartsRequest?.(
        user.uid,
        user.displayName || user.email,
        user.role,
        selectedRequest.id,
        {
          ...requestData,
          mechanicName: requestData.mechanicName || 'Unknown',
          status: 'refunded'
        },
        reason
      );
      
      // Track in request history
      await trackRequestRefund(
        selectedRequest.id,
        user.uid,
        user.displayName || user.email,
        reason
      );
      
      // Send notification to mechanic
      if (requestData?.mechanicId) {
        await notifyRequestStatusChange(
          selectedRequest.id, 
          requestData.mechanicId, 
          'refunded',
          reason
        );
      }
      
      // Update the local state
      setRequests(prevRequests => 
        prevRequests.map(req => 
          req.id === selectedRequest.id 
            ? { 
                ...req, 
                status: 'refunded',
                refundedBy: user?.displayName || user?.email,
                refundedAt: new Date().toISOString(),
                refundReason: reason
              }
            : req
        )
      );
      
      messageApi.success('Request refunded successfully! Inventory has been restored.');
      setRefundModalOpen(false);
      setDetailsModalOpen(false);
      setSelectedRequest(null);
    } catch (error) {
      console.error('Error refunding request:', error);
      messageApi.error('Failed to refund request');
    } finally {
      setRefunding(false);
    }
  };

  const handleShowRefund = (request, e) => {
    if (e) e.stopPropagation();
    
    if (request.status !== 'approved') {
      messageApi.warning('Only approved requests can be refunded');
      return;
    }
    
    setSelectedRequest(request);
    setRefundModalOpen(true);
  };

  const toggleMobileCard = (requestId) => {
    setExpandedMobileCards(prev =>
      prev.includes(requestId)
        ? prev.filter(id => id !== requestId)
        : [...prev, requestId]
    );
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const calculateTotalTime = (request) => {
    if (!request.parts || !Array.isArray(request.parts)) return '0';
    return request.parts.reduce((sum, part) => sum + (part.quantity || 0), 0);
  };

  const filteredRequests = requests.filter(request => {
    const matchesSearch = 
      request.mechanicName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.carDetails?.plateNumber?.toLowerCase().includes(searchTerm.toLowerCase());
    
    // Filter by tab
    let matchesTab = true;
    if (activeTab === 'timeoff') {
      // Pending Requests tab - only show pending
      matchesTab = request.status === 'pending';
    } else if (activeTab === 'overtime') {
      // Approved Requests tab - only show approved
      matchesTab = request.status === 'approved';
    } else if (activeTab === 'refunded') {
      // Refunded Requests tab - only show refunded
      matchesTab = request.status === 'refunded';
    }
    // When activeTab === 'overview', matchesTab stays true - shows ALL statuses
    
    return matchesSearch && matchesTab;
  });

  const getStatusCounts = () => ({
    all: requests.length,
    pending: requests.filter(r => r.status === 'pending').length,
    approved: requests.filter(r => r.status === 'approved').length,
    refunded: requests.filter(r => r.status === 'refunded').length
  });

  const counts = getStatusCounts();

  if (loading) return <Loading text="Loading requests..." />;

  return (
    <div className="admin-requests-page">
      {user?.role === 'superadmin' ? <SuperAdminSidebar /> : <AdminSidebar />}

      <div className={`requests-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`}>
        <NavigationBar
          title="Parts Requests Management"
          onProfileClick={() => setProfileOpen(true)}
          userRole="admin"
          userName={user?.displayName || 'Admin'}
          userEmail={user?.email || ''}
        />

        <div className="requests-content">
          <h1 className="page-title">Parts Requests</h1>

          {/* Controls Card */}
          <div className="controls-card">
            {/* Tabs */}
            <div className="tabs">
              <button 
                className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
                onClick={() => setActiveTab('overview')}
              >
                Overview
              </button>
              <button 
                className={`tab ${activeTab === 'timeoff' ? 'active' : ''}`}
                onClick={() => setActiveTab('timeoff')}
              >
                Pending Requests
              </button>
              <button 
                className={`tab ${activeTab === 'overtime' ? 'active' : ''}`}
                onClick={() => setActiveTab('overtime')}
              >
                Approved Requests
              </button>
              <button 
                className={`tab ${activeTab === 'refunded' ? 'active' : ''}`}
                onClick={() => setActiveTab('refunded')}
              >
                Refunded Requests
              </button>
            </div>

            {/* Actions Bar */}
            <div className="actions-bar">
              <Input
                placeholder="Search by mechanic, customer, or plate number..."
                prefix={<SearchOutlined />}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ width: 280, paddingRight: '2.5rem' }}
                size="large"
              />
            </div>
          </div>

          {/* Table Card */}
          <div className="table-card">
            <div className="card-header">
              <h2>Parts Requests ({filteredRequests.length})</h2>
              <button className="view-all" onClick={fetchRequests}>Refresh</button>
            </div>

            <table className="data-table">
              <thead>
                <tr>
                  <th>Mechanic Head</th>
                  <th>Customer</th>
                  <th>Vehicle</th>
                  <th>Parts Count</th>
                  <th>Request Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.length > 0 ? (
                  filteredRequests.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((request) => (
                    <tr 
                      key={request.id} 
                      onClick={() => handleRowClick(request)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td>
                        <div className="name-cell">
                          <Avatar size={32} style={{ backgroundColor: '#3B82F6' }}>
                            {request.mechanicName?.charAt(0) || 'M'}
                          </Avatar>
                          <span>{request.mechanicName || 'Unknown Mechanic'}</span>
                        </div>
                      </td>
                      <td>{request.customerName || 'N/A'}</td>
                      <td>
                        {request.carDetails ? 
                          `${request.carDetails.year || ''} ${request.carDetails.make || ''} ${request.carDetails.model || ''}`.trim() || request.carDetails.plateNumber || 'N/A'
                          : 'N/A'}
                      </td>
                      <td>{request.parts?.length || 0} items</td>
                      <td>{formatDate(request.createdAt)}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span className={`status ${request.status || 'pending'}`}>
                            {(request.status || 'pending').charAt(0).toUpperCase() + (request.status || 'pending').slice(1)}
                          </span>
                          {request.isModified && (
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '4px 8px',
                              borderRadius: '12px',
                              fontSize: '11px',
                              fontWeight: 600,
                              backgroundColor: '#FEF3C7',
                              color: '#92400E',
                              border: '1px solid #FCD34D'
                            }}>
                              <EditOutlined style={{ fontSize: '10px' }} />
                              Modified
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <Button
                            type="text"
                            size="small"
                            icon={<HistoryOutlined />}
                            onClick={(e) => handleShowHistory(request, e)}
                            title="View history"
                          />
                          {request.status === 'pending' && (
                            <Button
                              type="text"
                              size="small"
                              icon={<EditOutlined />}
                              onClick={(e) => handleEditRequest(request, e)}
                              title="Edit request"
                            />
                          )}
                          {request.status === 'approved' && (
                            <Button
                              type="text"
                              size="small"
                              danger
                              onClick={(e) => handleShowRefund(request, e)}
                              title="Refund request"
                            >
                              Refund
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '3rem', color: '#6B7280' }}>
                      {loading ? 'Loading requests...' : searchTerm ? 'No requests match your search' : requests.length === 0 ? 'No parts requests found in database' : 'No requests found'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Mobile Card List */}
            <div className="requests-mobile-list">
              {filteredRequests.length > 0 ? (
                filteredRequests.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map(request => {
                  const isExpanded = expandedMobileCards.includes(request.id);
                  const vehicleInfo = request.carDetails ? 
                    `${request.carDetails.year || ''} ${request.carDetails.make || ''} ${request.carDetails.model || ''}`.trim() || request.carDetails.plateNumber || 'N/A'
                    : 'N/A';
                  
                  return (
                    <div key={request.id} className="requests-mobile-card">
                      <div 
                        className="requests-mobile-card-header"
                        onClick={() => toggleMobileCard(request.id)}
                      >
                        <div className="requests-mobile-info">
                          <div className="requests-mobile-mechanic">
                            {request.mechanicName || 'Unknown Mechanic'}
                          </div>
                          <div className="requests-mobile-customer">
                            Customer: {request.customerName || 'N/A'}
                          </div>
                        </div>
                        <ChevronDown 
                          size={20} 
                          className={`requests-mobile-toggle ${isExpanded ? 'expanded' : ''}`}
                        />
                      </div>

                      <div className="requests-mobile-meta">
                        <span className="requests-mobile-badge vehicle">
                          <Car size={14} />
                          {vehicleInfo}
                        </span>
                        <span className="requests-mobile-badge parts">
                          <Package size={14} />
                          {request.parts?.length || 0} parts
                        </span>
                        <span className={`requests-mobile-badge status-${request.status || 'pending'}`}>
                          {(request.status || 'pending').charAt(0).toUpperCase() + (request.status || 'pending').slice(1)}
                        </span>
                        {request.isModified && (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '4px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: '#FEF3C7',
                            color: '#92400E',
                            border: '1px solid #FCD34D'
                          }}>
                            <EditOutlined style={{ fontSize: '10px' }} />
                            Modified
                          </span>
                        )}
                      </div>

                      {isExpanded && (
                        <div className="requests-mobile-expanded">
                          <div className="requests-mobile-detail">
                            <span className="requests-mobile-detail-label">Request Date</span>
                            <span className="requests-mobile-detail-value">{formatDate(request.createdAt)}</span>
                          </div>
                          {request.carDetails?.plateNumber && (
                            <div className="requests-mobile-detail">
                              <span className="requests-mobile-detail-label">Plate Number</span>
                              <span className="requests-mobile-detail-value">{request.carDetails.plateNumber}</span>
                            </div>
                          )}
                          {request.notes && (
                            <div className="requests-mobile-detail">
                              <span className="requests-mobile-detail-label">Notes</span>
                              <span className="requests-mobile-detail-value">{request.notes}</span>
                            </div>
                          )}

                          <div className="requests-mobile-actions">
                            <button 
                              className="requests-mobile-view"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRowClick(request);
                              }}
                            >
                              <InfoCircleOutlined />
                              View Details
                            </button>
                            {request.status === 'pending' && (
                              <>
                                <button 
                                  className="requests-mobile-approve"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleApprove(request.id);
                                  }}
                                >
                                  <CheckOutlined />
                                  Approve
                                </button>
                                <button 
                                  className="requests-mobile-reject"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleReject(request.id);
                                  }}
                                >
                                  <CloseOutlined />
                                  Reject
                                </button>
                              </>
                            )}
                            {request.status === 'approved' && (
                              <button 
                                className="requests-mobile-reject"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleShowRefund(request, e);
                                }}
                              >
                                Refund
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div style={{ 
                  padding: '2rem', 
                  textAlign: 'center', 
                  color: '#6B7280',
                  fontSize: '0.875rem'
                }}>
                  {loading ? 'Loading requests...' : searchTerm ? 'No requests match your search' : requests.length === 0 ? 'No parts requests found in database' : 'No requests found'}
                </div>
              )}
            </div>

            {/* Pagination Controls */}
            {filteredRequests.length > itemsPerPage && (
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                padding: '16px 24px',
                borderTop: '1px solid #e5e7eb',
                flexWrap: 'wrap',
                gap: '12px'
              }}>
                <span style={{ 
                  color: '#6B7280',
                  fontSize: '14px'
                }}>
                  {((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, filteredRequests.length)} of {filteredRequests.length} entries
                </span>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    style={{
                      width: '32px',
                      height: '32px',
                      background: currentPage === 1 ? '#f3f4f6' : 'linear-gradient(135deg, #FFC300 0%, #FFD54F 100%)',
                      color: currentPage === 1 ? '#9ca3af' : '#000',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '12px',
                      fontWeight: '600'
                    }}
                  >
                    &lt;&lt;
                  </button>
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    style={{
                      width: '32px',
                      height: '32px',
                      background: currentPage === 1 ? '#f3f4f6' : 'linear-gradient(135deg, #FFC300 0%, #FFD54F 100%)',
                      color: currentPage === 1 ? '#9ca3af' : '#000',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '14px',
                      fontWeight: '600'
                    }}
                  >
                    &lt;
                  </button>
                  <input
                    type="number"
                    min="1"
                    max={Math.ceil(filteredRequests.length / itemsPerPage)}
                    value={currentPage}
                    onChange={(e) => {
                      const page = parseInt(e.target.value);
                      if (page >= 1 && page <= Math.ceil(filteredRequests.length / itemsPerPage)) {
                        setCurrentPage(page);
                      }
                    }}
                    style={{
                      width: '50px',
                      height: '32px',
                      textAlign: 'center',
                      background: '#fff',
                      color: '#374151',
                      border: '1px solid #FFC300',
                      borderRadius: '6px',
                      fontSize: '14px',
                      fontWeight: '600'
                    }}
                  />
                  <span style={{ color: '#FFC300', fontSize: '14px', fontWeight: '600' }}>of {Math.ceil(filteredRequests.length / itemsPerPage)}</span>
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filteredRequests.length / itemsPerPage)))}
                    disabled={currentPage >= Math.ceil(filteredRequests.length / itemsPerPage)}
                    style={{
                      width: '32px',
                      height: '32px',
                      background: currentPage >= Math.ceil(filteredRequests.length / itemsPerPage) ? '#f3f4f6' : 'linear-gradient(135deg, #FFC300 0%, #FFD54F 100%)',
                      color: currentPage >= Math.ceil(filteredRequests.length / itemsPerPage) ? '#9ca3af' : '#000',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: currentPage >= Math.ceil(filteredRequests.length / itemsPerPage) ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '14px',
                      fontWeight: '600'
                    }}
                  >
                    &gt;
                  </button>
                  <button
                    onClick={() => setCurrentPage(Math.ceil(filteredRequests.length / itemsPerPage))}
                    disabled={currentPage >= Math.ceil(filteredRequests.length / itemsPerPage)}
                    style={{
                      width: '32px',
                      height: '32px',
                      background: currentPage >= Math.ceil(filteredRequests.length / itemsPerPage) ? '#f3f4f6' : 'linear-gradient(135deg, #FFC300 0%, #FFD54F 100%)',
                      color: currentPage >= Math.ceil(filteredRequests.length / itemsPerPage) ? '#9ca3af' : '#000',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: currentPage >= Math.ceil(filteredRequests.length / itemsPerPage) ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '12px',
                      fontWeight: '600'
                    }}
                  >
                    &gt;&gt;
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Request Details Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingRight: '40px' }}>
            <span>Request Details</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <Button
                size="small"
                icon={<HistoryOutlined />}
                onClick={() => {
                  setDetailsModalOpen(false);
                  setHistoryModalOpen(true);
                }}
                style={{ background: '#FFC300', borderColor: '#FFC300', color: '#000' }}
              >
                History
              </Button>
              {selectedRequest?.status === 'pending' && (
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => {
                    setDetailsModalOpen(false);
                    setEditModalOpen(true);
                  }}
                  style={{ background: '#FFC300', borderColor: '#FFC300', color: '#000' }}
                >
                  Edit
                </Button>
              )}
              {selectedRequest?.status === 'approved' && (
                <Button
                  size="small"
                  danger
                  onClick={() => {
                    setDetailsModalOpen(false);
                    setRefundModalOpen(true);
                  }}
                >
                  Refund
                </Button>
              )}
            </div>
          </div>
        }
        open={detailsModalOpen}
        onCancel={() => {
          setDetailsModalOpen(false);
          setSelectedRequest(null);
        }}
        footer={null}
        width={700}
      >
        {selectedRequest && (
          <div style={{ padding: '1rem 0' }}>
            {/* Request Information */}
            <div style={{ marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', color: '#111827' }}>
                Request Information
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <p style={{ fontSize: '0.875rem', color: '#6B7280', marginBottom: '0.25rem' }}>Mechanic Head</p>
                  <p style={{ fontSize: '1rem', fontWeight: 600, color: '#111827', margin: 0 }}>
                    {selectedRequest.mechanicName || 'Unknown Mechanic'}
                  </p>
                </div>
                {selectedRequest.mechanicNames && selectedRequest.mechanicNames.length > 0 && (
                  <div>
                    <p style={{ fontSize: '0.875rem', color: '#6B7280', marginBottom: '0.25rem' }}>Other Mechanics</p>
                    <p style={{ fontSize: '1rem', fontWeight: 600, color: '#111827', margin: 0 }}>
                      {selectedRequest.mechanicNames.join(', ')}
                    </p>
                  </div>
                )}
                <div>
                  <p style={{ fontSize: '0.875rem', color: '#6B7280', marginBottom: '0.25rem' }}>Customer</p>
                  <p style={{ fontSize: '1rem', fontWeight: 600, color: '#111827', margin: 0 }}>
                    {selectedRequest.customerName || 'N/A'}
                  </p>
                </div>
                <div>
                  <p style={{ fontSize: '0.875rem', color: '#6B7280', marginBottom: '0.25rem' }}>Request Date</p>
                  <p style={{ fontSize: '1rem', fontWeight: 600, color: '#111827', margin: 0 }}>
                    {formatDate(selectedRequest.createdAt)}
                  </p>
                </div>
                <div>
                  <p style={{ fontSize: '0.875rem', color: '#6B7280', marginBottom: '0.25rem' }}>Status</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className={`status ${selectedRequest.status || 'pending'}`}>
                      {(selectedRequest.status || 'pending').charAt(0).toUpperCase() + (selectedRequest.status || 'pending').slice(1)}
                    </span>
                    {selectedRequest.isModified && (
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 8px',
                        borderRadius: '12px',
                        fontSize: '11px',
                        fontWeight: 600,
                        backgroundColor: '#FEF3C7',
                        color: '#92400E',
                        border: '1px solid #FCD34D'
                      }}>
                        <EditOutlined style={{ fontSize: '10px' }} />
                        Modified
                      </span>
                    )}
                  </div>
                  {selectedRequest.isModified && selectedRequest.lastModified && (
                    <p style={{ fontSize: '0.75rem', color: '#6B7280', marginTop: '0.25rem', margin: 0 }}>
                      Last modified: {formatDate(selectedRequest.lastModified)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Vehicle Information */}
            {selectedRequest.carDetails && (
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', color: '#111827' }}>
                  Vehicle Information
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <p style={{ fontSize: '0.875rem', color: '#6B7280', marginBottom: '0.25rem' }}>Vehicle</p>
                    <p style={{ fontSize: '1rem', fontWeight: 600, color: '#111827', margin: 0 }}>
                      {`${selectedRequest.carDetails.year || ''} ${selectedRequest.carDetails.make || ''} ${selectedRequest.carDetails.model || ''}`.trim() || 'N/A'}
                    </p>
                  </div>
                  {selectedRequest.carDetails.plateNumber && (
                    <div>
                      <p style={{ fontSize: '0.875rem', color: '#6B7280', marginBottom: '0.25rem' }}>Plate Number</p>
                      <p style={{ fontSize: '1rem', fontWeight: 600, color: '#111827', margin: 0 }}>
                        {selectedRequest.carDetails.plateNumber}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Parts Requested */}
            {selectedRequest.parts && selectedRequest.parts.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', color: '#111827' }}>
                  Parts Requested ({selectedRequest.parts.length} items)
                </h3>
                <div style={{ border: '1px solid #E5E7EB', borderRadius: '8px', overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead style={{ background: '#F9FAFB' }}>
                      <tr>
                        <th style={{ padding: '0.75rem', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600, color: '#6B7280' }}>
                          Part Name
                        </th>
                        <th style={{ padding: '0.75rem', textAlign: 'center', fontSize: '0.875rem', fontWeight: 600, color: '#6B7280' }}>
                          Quantity
                        </th>
                        <th style={{ padding: '0.75rem', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600, color: '#6B7280' }}>
                          Work Performed
                        </th>
                        <th style={{ padding: '0.75rem', textAlign: 'right', fontSize: '0.875rem', fontWeight: 600, color: '#6B7280' }}>
                          Price
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedRequest.parts.map((part, index) => (
                        <tr key={index} style={{ borderTop: '1px solid #E5E7EB' }}>
                          <td style={{ padding: '0.75rem', fontSize: '0.875rem', color: '#111827' }}>
                            {part.name || 'N/A'}
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'center', fontSize: '0.875rem', color: '#111827' }}>
                            {part.quantity || 0}
                          </td>
                          <td style={{ padding: '0.75rem', fontSize: '0.875rem', color: '#6B7280', fontStyle: part.workPerformed ? 'normal' : 'italic' }}>
                            {part.workPerformed || 'No work details provided'}
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>
                            ₱{((part.price || 0) * (part.quantity || 0)).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot style={{ background: '#F9FAFB', borderTop: '2px solid #E5E7EB' }}>
                      <tr>
                        <td colSpan="3" style={{ padding: '0.75rem', fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>
                          Parts Total
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right', fontSize: '1rem', fontWeight: 700, color: '#111827' }}>
                          ₱{selectedRequest.parts.reduce((sum, part) => sum + ((part.price || 0) * (part.quantity || 0)), 0).toLocaleString()}
                        </td>
                      </tr>
                      {(selectedRequest.status === 'pending' || selectedRequest.laborCost > 0 || selectedRequest.serviceFee > 0) && (
                        <tr>
                          <td colSpan="3" style={{ padding: '0.75rem', fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>
                            Service Fee / Labor Cost
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', fontSize: '1rem', fontWeight: 700, color: '#111827' }}>
                            {selectedRequest.status === 'pending' ? (
                              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                <Input
                                  type="number"
                                  min={0}
                                  step={0.01}
                                  value={laborCost || ''}
                                  onChange={(e) => setLaborCost(parseFloat(e.target.value) || 0)}
                                  placeholder="Enter labor cost"
                                  addonBefore="₱"
                                  size="large"
                                  style={{ 
                                    width: '220px',
                                    textAlign: 'right'
                                  }}
                                  inputMode="decimal"
                                />
                              </div>
                            ) : (
                              `₱${(selectedRequest.laborCost || selectedRequest.serviceFee || 0).toLocaleString()}`
                            )}
                          </td>
                        </tr>
                      )}
                      {(selectedRequest.status !== 'pending' || laborCost > 0) && (
                        <tr style={{ borderTop: '2px solid #FBBF24' }}>
                          <td colSpan="3" style={{ padding: '0.75rem', fontSize: '1rem', fontWeight: 700, color: '#111827' }}>
                            Grand Total
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', fontSize: '1.25rem', fontWeight: 700, color: '#FBBF24' }}>
                            ₱{(selectedRequest.parts.reduce((sum, part) => sum + ((part.price || 0) * (part.quantity || 0)), 0) + (selectedRequest.status === 'pending' ? laborCost : (selectedRequest.laborCost || selectedRequest.serviceFee || 0))).toLocaleString()}
                          </td>
                        </tr>
                      )}
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {/* Work Details - Show detailed work/parts pairs */}
            {selectedRequest.workDetails && selectedRequest.workDetails.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', color: '#111827' }}>
                  Detailed Work & Parts Breakdown
                </h3>
                {selectedRequest.workDetails.map((detail, index) => (
                  <div 
                    key={index}
                    style={{ 
                      marginBottom: '1rem',
                      padding: '1rem',
                      background: '#F9FAFB',
                      borderRadius: '8px',
                      border: '1px solid #E5E7EB'
                    }}
                  >
                    <div style={{ marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#6B7280', textTransform: 'uppercase' }}>
                        Entry {index + 1}
                      </span>
                    </div>
                    {detail.partsUsed && (
                      <div style={{ marginBottom: '0.5rem' }}>
                        <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>• Parts: </span>
                        <span style={{ fontSize: '0.875rem', color: '#374151' }}>{detail.partsUsed}</span>
                      </div>
                    )}
                    {detail.workPerformed && (
                      <div>
                        <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>• Work: </span>
                        <span style={{ fontSize: '0.875rem', color: '#374151' }}>{detail.workPerformed}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Notes */}
            {selectedRequest.notes && (
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem', color: '#111827' }}>
                  Notes
                </h3>
                <p style={{ padding: '1rem', background: '#FEF3C7', borderRadius: '8px', borderLeft: '4px solid #FBBF24', fontSize: '0.875rem', color: '#111827', margin: 0 }}>
                  {selectedRequest.notes}
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '2rem' }}>
              <Button 
                size="large"
                onClick={() => {
                  setDetailsModalOpen(false);
                  setSelectedRequest(null);
                }}
              >
                Close
              </Button>
              {selectedRequest.status === 'pending' && (
                <>
                  <Button 
                    danger
                    size="large"
                    onClick={() => handleReject(selectedRequest.id)}
                  >
                    Reject Request
                  </Button>
                  <Button 
                    type="primary"
                    size="large"
                    style={{ background: '#10B981', borderColor: '#10B981' }}
                    onClick={() => handleApprove(selectedRequest.id)}
                  >
                    Approve Request
                  </Button>
                </>
              )}
              {selectedRequest.status === 'approved' && (
                <Button 
                  danger
                  size="large"
                  onClick={() => {
                    setDetailsModalOpen(false);
                    setRefundModalOpen(true);
                  }}
                >
                  Refund Request
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <RequestHistoryModal
        open={historyModalOpen}
        onClose={() => {
          setHistoryModalOpen(false);
          setSelectedRequest(null);
        }}
        requestId={selectedRequest?.id}
        currentStatus={selectedRequest?.status}
        onUndoSuccess={handleUndoSuccess}
      />

      <AdminEditRequestModal
        open={editModalOpen}
        onClose={() => {
          setEditModalOpen(false);
          setSelectedRequest(null);
        }}
        request={selectedRequest}
        onSuccess={handleEditSuccess}
        user={user}
      />

      <RefundRequestModal
        open={refundModalOpen}
        onClose={() => {
          setRefundModalOpen(false);
          setSelectedRequest(null);
        }}
        request={selectedRequest}
        onConfirm={handleRefund}
        loading={refunding}
      />

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} user={user} />
    </div>
  );
}

export default function AdminRequests() {
  return (
    <ConfigProvider>
      <App>
        <AdminRequestsContent />
      </App>
    </ConfigProvider>
  );
}

