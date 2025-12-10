import React, { useState, useEffect } from 'react';
import { Modal, Timeline, Button, Spin, Empty, Tag, Descriptions, App } from 'antd';
import { ClockCircleOutlined, EditOutlined, UndoOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { getRequestHistory, undoRequestChange } from '../../utils/requestHistory';

const RequestHistoryModal = ({ open, onClose, requestId, currentStatus, onUndoSuccess }) => {
  const { message: messageApi } = App.useApp();
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [undoing, setUndoing] = useState(null);

  useEffect(() => {
    if (open && requestId) {
      loadHistory();
    }
  }, [open, requestId]);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const historyData = await getRequestHistory(requestId);
      setHistory(historyData);
    } catch (error) {
      console.error('Error loading history:', error);
      messageApi.error('Failed to load history');
    } finally {
      setLoading(false);
    }
  };

  const handleUndo = async (changeId) => {
    setUndoing(changeId);
    try {
      await undoRequestChange(requestId, changeId);
      messageApi.success('Change undone successfully');
      await loadHistory();
      if (onUndoSuccess) {
        onUndoSuccess();
      }
    } catch (error) {
      console.error('Error undoing change:', error);
      messageApi.error(error.message || 'Failed to undo change');
    } finally {
      setUndoing(null);
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const renderChangeDetails = (change) => {
    if (!change.changes || Object.keys(change.changes).length === 0) {
      return <p style={{ color: '#6B7280', fontStyle: 'italic', margin: '8px 0' }}>No changes recorded</p>;
    }

    return (
      <div style={{ marginTop: '12px' }}>
        {Object.entries(change.changes).map(([field, values]) => {
          // Handle parts array specially
          if (field === 'parts') {
            return (
              <div key={field} style={{ marginBottom: '12px' }}>
                <strong style={{ color: '#111827' }}>Parts Modified:</strong>
                <div style={{ marginTop: '8px', padding: '12px', background: '#F3F4F6', borderRadius: '6px' }}>
                  {values.removed && values.removed.length > 0 && (
                    <div style={{ marginBottom: '8px' }}>
                      <Tag color="red">Removed</Tag>
                      {values.removed.map((part, idx) => (
                        <div key={idx} style={{ marginLeft: '12px', fontSize: '0.875rem', color: '#6B7280' }}>
                          • {part.name} (Qty: {part.quantity})
                        </div>
                      ))}
                    </div>
                  )}
                  {values.added && values.added.length > 0 && (
                    <div style={{ marginBottom: '8px' }}>
                      <Tag color="green">Added</Tag>
                      {values.added.map((part, idx) => (
                        <div key={idx} style={{ marginLeft: '12px', fontSize: '0.875rem', color: '#6B7280' }}>
                          • {part.name} (Qty: {part.quantity})
                        </div>
                      ))}
                    </div>
                  )}
                  {values.modified && values.modified.length > 0 && (
                    <div>
                      <Tag color="orange">Modified</Tag>
                      {values.modified.map((part, idx) => (
                        <div key={idx} style={{ marginLeft: '12px', fontSize: '0.875rem', color: '#6B7280' }}>
                          • {part.name}: Qty {part.from} → {part.to}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          }

          // Handle simple field changes
          return (
            <div key={field} style={{ marginBottom: '8px', fontSize: '0.875rem' }}>
              <strong style={{ color: '#111827', textTransform: 'capitalize' }}>{field}:</strong>
              <span style={{ color: '#6B7280', marginLeft: '8px' }}>
                {values.from !== undefined && values.from !== null ? (
                  <span style={{ textDecoration: 'line-through', color: '#EF4444' }}>
                    {String(values.from)}
                  </span>
                ) : (
                  <span style={{ color: '#EF4444' }}>None</span>
                )}
                <span style={{ margin: '0 8px', color: '#9CA3AF' }}>→</span>
                {values.to !== undefined && values.to !== null ? (
                  <span style={{ color: '#10B981', fontWeight: 600 }}>
                    {String(values.to)}
                  </span>
                ) : (
                  <span style={{ color: '#9CA3AF' }}>None</span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  const getActionIcon = (actionType) => {
    switch (actionType) {
      case 'create':
        return <CheckCircleOutlined style={{ color: '#10B981' }} />;
      case 'edit':
        return <EditOutlined style={{ color: '#F59E0B' }} />;
      case 'approve':
        return <CheckCircleOutlined style={{ color: '#3B82F6' }} />;
      case 'reject':
        return <CloseCircleOutlined style={{ color: '#EF4444' }} />;
      case 'undo':
        return <UndoOutlined style={{ color: '#8B5CF6' }} />;
      case 'refund':
        return <UndoOutlined style={{ color: '#DC2626' }} />;
      default:
        return <ClockCircleOutlined />;
    }
  };

  const getActionColor = (actionType) => {
    switch (actionType) {
      case 'create':
        return '#10B981';
      case 'edit':
        return '#F59E0B';
      case 'approve':
        return '#3B82F6';
      case 'reject':
        return '#EF4444';
      case 'undo':
        return '#8B5CF6';
      case 'refund':
        return '#DC2626';
      default:
        return '#6B7280';
    }
  };

  return (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ClockCircleOutlined style={{ color: '#FBBF24' }} />
          <span>Request Change History</span>
        </div>
      }
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="close" onClick={onClose}>
          Close
        </Button>
      ]}
      width={800}
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem' }}>
          <Spin size="large" />
          <p style={{ marginTop: '1rem', color: '#6B7280' }}>Loading history...</p>
        </div>
      ) : history.length === 0 ? (
        <Empty
          description="No change history found"
          style={{ padding: '2rem' }}
        />
      ) : (
        <Timeline
          items={history.map((change, index) => ({
            dot: getActionIcon(change.actionType),
            color: getActionColor(change.actionType),
            children: (
              <div style={{ paddingBottom: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <strong style={{ fontSize: '1rem', color: '#111827' }}>
                        {change.actionType.charAt(0).toUpperCase() + change.actionType.slice(1)}
                      </strong>
                      {change.isUndone && (
                        <Tag color="purple">Undone</Tag>
                      )}
                    </div>
                    <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>
                      By {change.userName} • {formatDate(change.timestamp)}
                    </div>
                  </div>
                  
                  {/* Show undo button for edits that haven't been undone and request is still pending */}
                  {change.actionType === 'edit' && 
                   !change.isUndone && 
                   currentStatus === 'pending' && 
                   index === 0 && (
                    <Button
                      type="primary"
                      danger
                      size="small"
                      icon={<UndoOutlined />}
                      onClick={() => handleUndo(change.id)}
                      loading={undoing === change.id}
                    >
                      Undo
                    </Button>
                  )}
                </div>

                {change.reason && (
                  <div style={{ 
                    padding: '8px 12px', 
                    background: '#FEF3C7', 
                    borderRadius: '6px', 
                    borderLeft: '3px solid #FBBF24',
                    marginTop: '8px',
                    marginBottom: '8px'
                  }}>
                    <strong style={{ fontSize: '0.75rem', color: '#92400E', textTransform: 'uppercase' }}>
                      Reason:
                    </strong>
                    <p style={{ margin: '4px 0 0 0', fontSize: '0.875rem', color: '#78350F' }}>
                      {change.reason}
                    </p>
                  </div>
                )}

                {renderChangeDetails(change)}
              </div>
            )
          }))}
        />
      )}
    </Modal>
  );
};

export default RequestHistoryModal;
