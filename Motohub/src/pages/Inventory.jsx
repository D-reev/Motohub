import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { getFirestore, collection, getDocs, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { SearchOutlined, PlusOutlined, EditOutlined, DeleteOutlined, FilterOutlined, TagOutlined, ExclamationCircleOutlined, DollarOutlined } from '@ant-design/icons';
import { Table, Tag, Input, Button, Space, Avatar, ConfigProvider, Select, Modal, App } from 'antd';
import { PackagePlus, ChevronDown, Package, Zap, Settings, Disc, Wind, Battery, Car, ShoppingBag } from 'lucide-react';
import AdminSidebar from '../components/AdminSidebar';
import SuperAdminSidebar from '../components/SuperAdminSidebar';
import AddPartModal from '../components/modals/AddPartModal';
import EditPartModal from '../components/modals/EditPartModal';
import RestockModal from '../components/modals/RestockModal';
import NavigationBar from '../components/NavigationBar';
import ProfileModal from '../components/modals/ProfileModal';
import Loading from '../components/Loading';
import { logHelpers } from '../utils/logger';
import '../css/Inventory.css';

const { Option } = Select;

function InventoryPage() {
  const { message: messageApi } = App.useApp();
  const { sidebarOpen } = useSidebar();
  const [profileOpen, setProfileOpen] = useState(false);
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editPart, setEditPart] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [expandedRowKeys, setExpandedRowKeys] = useState([]);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [partToDelete, setPartToDelete] = useState(null);
  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [partToRestock, setPartToRestock] = useState(null);
  const [expandedMobileCards, setExpandedMobileCards] = useState([]);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const { user } = useAuth();
  const db = getFirestore();

  useEffect(() => {
    fetchParts();
  }, []);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const fetchParts = async () => {
    try {
      const partsCollection = collection(db, 'inventory');
      const snapshot = await getDocs(partsCollection);
      const partsList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setParts(partsList);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching parts:', error);
      setLoading(false);
    }
  };

  const handleAddPart = async (partData) => {
    try {
      const partsRef = collection(db, 'inventory');
      const docRef = await addDoc(partsRef, {
        ...partData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      
      // Log the creation
      await logHelpers.createPart(
        user.uid,
        user.displayName || user.email,
        user.role,
        { id: docRef.id, ...partData }
      );
      
      fetchParts();
      setIsAddModalOpen(false);
    } catch (error) {
      console.error('Error adding part:', error);
    }
  };

  const handleUpdatePart = async (id, updates) => {
    try {
      // Get old data for logging
      const oldPart = parts.find(p => p.id === id);
      
      const partRef = doc(db, 'inventory', id);
      await updateDoc(partRef, {
        ...updates,
        updatedAt: new Date().toISOString()
      });
      
      // Log the update
      if (oldPart) {
        await logHelpers.updatePart(
          user.uid,
          user.displayName || user.email,
          user.role,
          id,
          oldPart,
          { ...oldPart, ...updates }
        );
      }
      
      fetchParts();
      setEditPart(null);
      setIsEditModalOpen(false);
      setExpandedRowKeys([]);
    } catch (error) {
      console.error('Error updating part:', error);
    }
  };

  const handleDeletePart = async (id) => {
    setPartToDelete(id);
    setDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!partToDelete) return;
    
    try {
      // Get part data before deletion for logging
      const partToDeleteData = parts.find(p => p.id === partToDelete);
      
      await deleteDoc(doc(db, 'inventory', partToDelete));
      
      // Log the deletion
      if (partToDeleteData) {
        try {
          console.log('Attempting to log part deletion:', partToDeleteData);
          await logHelpers.deletePart(
            user.uid,
            user.displayName || user.email,
            user.role,
            partToDeleteData
          );
          console.log('Part deletion logged successfully');
        } catch (logError) {
          console.error('Error logging part deletion:', logError);
        }
      }
      
      // Update local state
      setParts(prevParts => prevParts.filter(part => part.id !== partToDelete));
      
      if (expandedRowKeys.includes(partToDelete)) {
        setExpandedRowKeys([]);
      }
      
      messageApi.success('Part deleted successfully!');
      setDeleteModalOpen(false);
      setPartToDelete(null);
    } catch (error) {
      console.error('Error deleting part:', error);
      messageApi.error('Failed to delete part');
    }
  };

  const cancelDelete = () => {
    setDeleteModalOpen(false);
    setPartToDelete(null);
  };

  const handleEditFromDeleteModal = () => {
    const part = parts.find(p => p.id === partToDelete);
    if (part) {
      setEditPart(part);
      setIsEditModalOpen(true);
      setDeleteModalOpen(false);
      setPartToDelete(null);
    }
  };

  const handleRestock = (part) => {
    setPartToRestock(part);
    setRestockModalOpen(true);
  };

  const handleRestockUpdate = async (id, updates) => {
    try {
      // Get old part data for logging
      const oldPart = parts.find(p => p.id === id);
      const oldStock = oldPart?.quantity || oldPart?.stock || 0;
      const newStock = updates.quantity || updates.stock || 0;
      const addedQty = newStock - oldStock;
      
      const partRef = doc(db, 'inventory', id);
      
      // Filter out undefined values to prevent Firebase errors
      const cleanUpdates = Object.entries(updates).reduce((acc, [key, value]) => {
        if (value !== undefined && value !== null) {
          acc[key] = value;
        }
        return acc;
      }, {});
      
      const updateData = {
        ...cleanUpdates,
        updatedAt: new Date().toISOString()
      };
      
      await updateDoc(partRef, updateData);
      
      // Log the restock
      if (oldPart && addedQty > 0) {
        await logHelpers.restockPart(
          user.uid,
          user.displayName || user.email,
          user.role,
          oldPart.name,
          oldStock,
          newStock,
          addedQty
        );
      }
      
      // Update local state with the same data
      setParts(prevParts => 
        prevParts.map(part => 
          part.id === id ? { ...part, ...updateData } : part
        )
      );
      
      messageApi.success('Inventory restocked successfully!');
      
      setRestockModalOpen(false);
      setPartToRestock(null);
    } catch (error) {
      console.error('Error restocking part:', error);
      messageApi.error('Failed to restock inventory');
      throw error;
    }
  };

  const filteredParts = parts.filter(part => {
    const matchesSearch = part.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         part.category?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'all' || part.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getCategoryIcon = (category) => {
    const iconProps = { size: 24 };
    switch(category?.toLowerCase()) {
      case 'engine':
        return <Zap {...iconProps} />;
      case 'transmission':
        return <Settings {...iconProps} />;
      case 'brake':
        return <Disc {...iconProps} />;
      case 'suspension':
        return <Wind {...iconProps} />;
      case 'electrical':
        return <Battery {...iconProps} />;
      case 'body':
        return <Car {...iconProps} />;
      case 'accessories':
        return <ShoppingBag {...iconProps} />;
      default:
        return <Package {...iconProps} />;
    }
  };

  const getPartInitials = (name) => {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const handleRowExpand = (expanded, record) => {
    const keys = expanded ? [record.id] : [];
    setExpandedRowKeys(keys);
  };

  const handleRowClick = (record) => {
    const isExpanded = expandedRowKeys.includes(record.id);
    setExpandedRowKeys(isExpanded ? [] : [record.id]);
  };

  const toggleMobileCard = (partId) => {
    setExpandedMobileCards(prev =>
      prev.includes(partId)
        ? prev.filter(id => id !== partId)
        : [...prev, partId]
    );
  };

  // Get unique categories for filter
  const allCategories = [...new Set(parts.map(part => part.category).filter(Boolean))];
  const sortedCategories = allCategories
    .filter(cat => cat.toLowerCase() !== 'other' && cat.toLowerCase() !== 'others')
    .sort((a, b) => a.localeCompare(b));
  const otherCategory = allCategories.find(cat => cat.toLowerCase() === 'other' || cat.toLowerCase() === 'others');
  const categories = ['all', ...sortedCategories, ...(otherCategory ? [otherCategory] : [])];

  // Expanded row render
  const expandedRowRender = (record) => {
    return (
      <div className="inventory-expanded-info">
        <div className="inventory-expanded-grid">
          <div className="inventory-expanded-item">
            <span className="inventory-expanded-label">Part ID</span>
            <span className="inventory-expanded-value">{record.id || 'N/A'}</span>
          </div>
          <div className="inventory-expanded-item">
            <span className="inventory-expanded-label">Min Stock Level</span>
            <span className="inventory-expanded-value">{record.minStock || '0'}</span>
          </div>
          <div className="inventory-expanded-item">
            <span className="inventory-expanded-label">Supplier</span>
            <span className="inventory-expanded-value">{record.supplier || 'Not specified'}</span>
          </div>
          <div className="inventory-expanded-item">
            <span className="inventory-expanded-label">Last Updated</span>
            <span className="inventory-expanded-value">{formatDate(record.updatedAt)}</span>
          </div>
        </div>
        <div className="inventory-expanded-actions">
          <Button
            type="primary"
            icon={<PackagePlus size={18} />}
            onClick={() => handleRestock(record)}
            style={{
              background: '#059669',
              borderColor: '#059669',
              color: '#FFFFFF',
              fontWeight: 600,
            }}
          >
            Restock
          </Button>
          <Button
            type="primary"
            icon={<EditOutlined />}
            onClick={() => {
              setEditPart(record);
              setIsEditModalOpen(true);
            }}
            style={{
              background: '#FBBF24',
              borderColor: '#FBBF24',
              color: '#111827',
              fontWeight: 600,
            }}
          >
            Edit Part
          </Button>
          <Button
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDeletePart(record.id)}
          >
            Delete Part
          </Button>
        </div>
      </div>
    );
  };

  // Table columns configuration
  const columns = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 100,
      render: (text) => (
        <span style={{ fontFamily: 'monospace', color: '#6B7280', fontSize: '13px' }}>
          {text?.substring(0, 8) || 'N/A'}
        </span>
      ),
    },
    {
      title: 'Part Name',
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <Space>
          <Avatar 
            size={32}
            style={{ 
              backgroundColor: '#F3F4F6', 
              color: '#6B7280',
              fontWeight: 500,
              fontSize: '12px'
            }}
            {...(record.image && { src: record.image })}
            icon={!record.image ? getCategoryIcon(record.category) : null}
          >
            {!record.image && !record.category ? getPartInitials(text) : null}
          </Avatar>
          <span style={{ fontWeight: 500, color: '#111827' }}>
            {text || 'Unknown Part'}
          </span>
        </Space>
      ),
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (text) => (
        <span style={{ color: '#6B7280' }}>{text || 'Uncategorized'}</span>
      ),
    },
    {
      title: 'Stock',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      render: (quantity, record) => {
        const isLowStock = quantity <= (record.minStock || 0);
        return (
          <span style={{ 
            color: isLowStock ? '#DC2626' : '#059669',
            fontWeight: 600,
            fontSize: '14px'
          }}>
            {quantity || 0}
          </span>
        );
      },
    },
    {
      title: 'Unit Price',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 120,
      render: (unitPrice) => (
        <span style={{ fontWeight: 500, color: '#6B7280' }}>
          ₱{unitPrice?.toFixed(2) || '0.00'}
        </span>
      ),
    },
    {
      title: 'Markup',
      dataIndex: 'markupPercentage',
      key: 'markupPercentage',
      width: 100,
      render: (markup) => (
        <span style={{ fontWeight: 500, color: '#059669' }}>
          {markup || 0}%
        </span>
      ),
    },
    {
      title: 'Sales Price',
      dataIndex: 'price',
      key: 'price',
      width: 120,
      render: (price) => (
        <span style={{ fontWeight: 600, color: '#111827' }}>
          ₱{price?.toFixed(2) || '0.00'}
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status) => {
        const statusConfig = {
          Available: { color: '#059669', bg: '#D1FAE5', label: 'Available' },
          Unavailable: { color: '#DC2626', bg: '#FEE2E2', label: 'Unavailable' },
          'Low Stock': { color: '#D97706', bg: '#FEF3C7', label: 'Low Stock' },
        };
        const config = statusConfig[status] || statusConfig.Available;
        return (
          <Tag 
            style={{ 
              backgroundColor: config.bg,
              color: config.color,
              border: 'none',
              borderRadius: '6px',
              padding: '4px 12px',
              fontWeight: 500,
              fontSize: '13px'
            }}
          >
            {config.label}
          </Tag>
        );
      },
    },
  ];

  if (loading) {
    return <Loading text="Loading inventory..." />;
  }

  return (
    <div className="inventory-page">
      {user?.role === 'superadmin' ? <SuperAdminSidebar /> : <AdminSidebar />}

      <div className={`main-content ${!sidebarOpen ? 'sidebar-collapsed' : ''}`}>
        <NavigationBar
          title="Inventory Management"
          onProfileClick={() => setProfileOpen(true)}
          userRole="admin"
          userName={user?.displayName || 'Admin'}
          userEmail={user?.email || ''}
        />

        <div className="inventory-container">
          <div className="inventory-table-card">
            <div className="inventory-table-header">
              <div className="inventory-table-header-left">
                <h1 className="inventory-table-title">Parts Inventory</h1>
                <span className="inventory-table-subtitle">
                    Showing {filteredParts.length} of {parts.length} parts
                  </span>
                </div>
                <div className="inventory-table-actions">
                  <Select
                    value={categoryFilter}
                    onChange={(value) => setCategoryFilter(value)}
                    style={{ 
                      width: 180,
                      borderRadius: 8,
                    }}
                    size="large"
                    suffixIcon={<FilterOutlined />}
                    placement={isMobile ? "topLeft" : "bottomLeft"}
                    getPopupContainer={(trigger) => trigger.parentNode}
                  >
                    <Option value="all">All Categories</Option>
                    {categories.filter(cat => cat !== 'all').map(category => (
                      <Option key={category} value={category}>{category}</Option>
                    ))}
                  </Select>
                  <Input
                    placeholder="Search parts..."
                    prefix={<SearchOutlined style={{ color: '#9CA3AF' }} />}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{ 
                      width: 280,
                      borderRadius: 8,
                    }}
                    size="large"
                  />
                  <Button 
                    type="primary"
                    icon={<PlusOutlined />}
                    size="large"
                    onClick={() => setIsAddModalOpen(true)}
                    style={{
                      background: '#FBBF24',
                      borderColor: '#FBBF24',
                      color: '#111827',
                      fontWeight: 600,
                      borderRadius: 8,
                    }}
                  >
                    Add Part
                  </Button>
                </div>
              </div>

              {/* Category Text Module Display */}
              <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                padding: '16px',
                background: 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)',
                borderRadius: '8px',
                border: '1px solid #FCD34D',
                margin: '0 16px 16px 16px'
              }}>
                <div style={{ width: '100%', marginBottom: '8px' }}>
                  <span style={{ fontWeight: 600, color: '#92400E', fontSize: '14px' }}>
                    📦 Categories:
                  </span>
                </div>
                {categories.map((cat, idx) => (
                  <span
                    key={idx}
                    onClick={() => setCategoryFilter(cat)}
                    style={{
                      padding: '6px 14px',
                      background: categoryFilter === cat ? '#FBBF24' : '#FFF',
                      color: categoryFilter === cat ? '#FFF' : '#78350F',
                      borderRadius: '6px',
                      fontSize: '13px',
                      fontWeight: categoryFilter === cat ? 600 : 500,
                      cursor: 'pointer',
                      border: categoryFilter === cat ? '2px solid #D97706' : '1px solid #FDE68A',
                      transition: 'all 0.2s',
                      display: 'inline-block',
                      textTransform: 'capitalize',
                      boxShadow: categoryFilter === cat ? '0 2px 4px rgba(0,0,0,0.1)' : 'none'
                    }}
                    onMouseEnter={(e) => {
                      if (categoryFilter !== cat) {
                        e.target.style.background = '#FEF3C7';
                        e.target.style.borderColor = '#FBBF24';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (categoryFilter !== cat) {
                        e.target.style.background = '#FFF';
                        e.target.style.borderColor = '#FDE68A';
                      }
                    }}
                  >
                    {cat === 'all' ? '🏷️ All' : cat}
                  </span>
                ))}
              </div>

              <div className="inventory-table-container">
                <Table
                  columns={columns}
                  dataSource={filteredParts.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)}
                  rowKey="id"
                  expandable={{
                    expandedRowRender,
                    expandedRowKeys,
                    onExpand: handleRowExpand,
                    expandIcon: () => null,
                  }}
                  onRow={(record) => ({
                    onClick: () => handleRowClick(record),
                    style: { cursor: 'pointer' }
                  })}
                  pagination={false}
                  locale={{
                    emptyText: searchTerm ? 'No parts found matching your search.' : 'No parts available in inventory.'
                  }}
                  className="inventory-data-table"
                />

                {/* Mobile Card List */}
                <div className="inventory-mobile-list">
                  {filteredParts.length > 0 ? (
                    filteredParts.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map(part => {
                      const isExpanded = expandedMobileCards.includes(part.id);
                      const isLowStock = part.quantity <= (part.minStock || 0);
                      
                      return (
                        <div key={part.id} className="inventory-mobile-card">
                          <div 
                            className="inventory-mobile-card-header"
                            onClick={() => toggleMobileCard(part.id)}
                          >
                            <Avatar
                              size={48}
                              src={part.image}
                              icon={!part.image ? getCategoryIcon(part.category) : null}
                              style={{ 
                                backgroundColor: '#F59E0B', 
                                flexShrink: 0,
                                marginRight: '12px'
                              }}
                            >
                              {!part.image && !part.category ? part.name?.[0] : null}
                            </Avatar>
                            <div className="inventory-mobile-info">
                              <div className="inventory-mobile-name">{part.name || 'Unknown Part'}</div>
                              <div className="inventory-mobile-brand">{part.category || 'Uncategorized'}</div>
                            </div>
                            <ChevronDown 
                              size={20} 
                              className={`inventory-mobile-toggle ${isExpanded ? 'expanded' : ''}`}
                            />
                          </div>

                          <div className="inventory-mobile-meta">
                            <span className={`inventory-mobile-badge quantity ${isLowStock ? 'low' : ''}`}>
                              <Package size={14} />
                              {part.quantity || 0} in stock
                            </span>
                            <span className="inventory-mobile-badge price">
                              <DollarOutlined />
                              ₱{part.price?.toFixed(2) || '0.00'}
                            </span>
                          </div>

                          {isExpanded && (
                            <div className="inventory-mobile-expanded">
                              <div className="inventory-mobile-detail">
                                <span className="inventory-mobile-detail-label">Part ID</span>
                                <span className="inventory-mobile-detail-value">{part.id?.substring(0, 8) || 'N/A'}</span>
                              </div>
                              <div className="inventory-mobile-detail">
                                <span className="inventory-mobile-detail-label">Status</span>
                                <span className="inventory-mobile-detail-value">
                                  {part.status || 'Available'}
                                </span>
                              </div>
                              <div className="inventory-mobile-detail">
                                <span className="inventory-mobile-detail-label">Min Stock</span>
                                <span className="inventory-mobile-detail-value">{part.minStock || '0'}</span>
                              </div>
                              <div className="inventory-mobile-detail">
                                <span className="inventory-mobile-detail-label">Supplier</span>
                                <span className="inventory-mobile-detail-value">{part.supplier || 'Not specified'}</span>
                              </div>
                              <div className="inventory-mobile-detail">
                                <span className="inventory-mobile-detail-label">Last Updated</span>
                                <span className="inventory-mobile-detail-value">{formatDate(part.updatedAt)}</span>
                              </div>

                              <div className="inventory-mobile-actions">
                                <button 
                                  className="inventory-mobile-restock"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRestock(part);
                                  }}
                                >
                                  <PackagePlus size={18} />
                                  Restock
                                </button>
                                <button 
                                  className="inventory-mobile-edit"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditPart(part);
                                    setIsEditModalOpen(true);
                                  }}
                                >
                                  <EditOutlined />
                                  Edit
                                </button>
                                <button 
                                  className="inventory-mobile-delete"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeletePart(part.id);
                                  }}
                                >
                                  <DeleteOutlined />
                                  Delete
                                </button>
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
                      {searchTerm ? 'No parts found matching your search.' : 'No parts available in inventory.'}
                    </div>
                  )}
                </div>

                {/* Pagination Controls */}
                {filteredParts.length > itemsPerPage && (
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
                      {((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, filteredParts.length)} of {filteredParts.length} entries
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
                        max={Math.ceil(filteredParts.length / itemsPerPage)}
                        value={currentPage}
                        onChange={(e) => {
                          const page = parseInt(e.target.value);
                          if (page >= 1 && page <= Math.ceil(filteredParts.length / itemsPerPage)) {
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
                      <span style={{ color: '#FFC300', fontSize: '14px', fontWeight: '600' }}>of {Math.ceil(filteredParts.length / itemsPerPage)}</span>
                      <button
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filteredParts.length / itemsPerPage)))}
                        disabled={currentPage >= Math.ceil(filteredParts.length / itemsPerPage)}
                        style={{
                          width: '32px',
                          height: '32px',
                          background: currentPage >= Math.ceil(filteredParts.length / itemsPerPage) ? '#f3f4f6' : 'linear-gradient(135deg, #FFC300 0%, #FFD54F 100%)',
                          color: currentPage >= Math.ceil(filteredParts.length / itemsPerPage) ? '#9ca3af' : '#000',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: currentPage >= Math.ceil(filteredParts.length / itemsPerPage) ? 'not-allowed' : 'pointer',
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
                        onClick={() => setCurrentPage(Math.ceil(filteredParts.length / itemsPerPage))}
                        disabled={currentPage >= Math.ceil(filteredParts.length / itemsPerPage)}
                        style={{
                          width: '32px',
                          height: '32px',
                          background: currentPage >= Math.ceil(filteredParts.length / itemsPerPage) ? '#f3f4f6' : 'linear-gradient(135deg, #FFC300 0%, #FFD54F 100%)',
                          color: currentPage >= Math.ceil(filteredParts.length / itemsPerPage) ? '#9ca3af' : '#000',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: currentPage >= Math.ceil(filteredParts.length / itemsPerPage) ? 'not-allowed' : 'pointer',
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
        </div>

        {/* Modals */}
        <AddPartModal 
          onClose={() => setIsAddModalOpen(false)}
          onAdd={handleAddPart}
          open={isAddModalOpen}
        />

        <EditPartModal 
          part={editPart}
          onClose={() => {
            setIsEditModalOpen(false);
            setEditPart(null);
          }}
          onUpdate={handleUpdatePart}
          open={isEditModalOpen}
        />

        <ProfileModal 
          open={profileOpen} 
          onClose={() => setProfileOpen(false)} 
          user={user} 
        />

        <RestockModal
          part={partToRestock}
          open={restockModalOpen}
          onClose={() => {
            setRestockModalOpen(false);
            setPartToRestock(null);
          }}
          onRestock={handleRestockUpdate}
        />

        {/* Delete Confirmation Modal */}
        <Modal
          title={
            <Space>
              <ExclamationCircleOutlined style={{ color: '#DC2626', fontSize: '24px' }} />
              <span>Delete Part</span>
            </Space>
          }
          open={deleteModalOpen}
          onCancel={cancelDelete}
          width={500}
          footer={[
            <Button
              key="cancel"
              size="large"
              onClick={cancelDelete}
            >
              Cancel
            </Button>,
            <Button
              key="edit"
              size="large"
              icon={<EditOutlined />}
              onClick={handleEditFromDeleteModal}
              style={{
                background: '#FBBF24',
                borderColor: '#FBBF24',
                color: '#111827',
                fontWeight: 600,
              }}
            >
              Edit Instead
            </Button>,
            <Button
              key="delete"
              danger
              size="large"
              onClick={confirmDelete}
              icon={<DeleteOutlined />}
            >
              Delete
            </Button>,
          ]}
        >
          <div style={{ padding: '1rem 0' }}>
            <p style={{ fontSize: '1rem', color: '#374151', marginBottom: '1rem' }}>
              Are you sure you want to delete this part from the inventory?
            </p>
            {partToDelete && parts.find(p => p.id === partToDelete) && (
              <div style={{
                padding: '1rem',
                background: '#FEF3C7',
                borderRadius: '8px',
                borderLeft: '4px solid #FBBF24'
              }}>
                <p style={{ margin: 0, fontWeight: 600, color: '#92400E' }}>
                  {parts.find(p => p.id === partToDelete)?.name}
                </p>
                <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.875rem', color: '#6B7280' }}>
                  Category: {parts.find(p => p.id === partToDelete)?.category || 'N/A'}
                </p>
              </div>
            )}
            <p style={{ 
              fontSize: '0.875rem', 
              color: '#DC2626', 
              marginTop: '1rem',
              marginBottom: 0,
              fontWeight: 500
            }}>
              ⚠️ This action cannot be undone.
            </p>
          </div>
        </Modal>
      </div>
  );
}

export default function InventoryContent() {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#FBBF24',
          colorLink: '#FBBF24',
          colorLinkHover: '#D97706',
          borderRadius: 8,
        },
        components: {
          Table: {
            headerBg: '#1F2937',
            headerColor: '#FFFFFF',
            rowHoverBg: '#F8FAFC',
          },
        },
      }}
    >
      <App>
        <InventoryPage />
      </App>
    </ConfigProvider>
  );
}
