import React, { useState } from 'react';
import { Modal, Form, Input, App, Alert } from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';

const { TextArea } = Input;

const RefundRequestModal = ({ open, onClose, request, onConfirm, loading }) => {
  const { message: messageApi } = App.useApp();
  const [form] = Form.useForm();

  const handleSubmit = async (values) => {
    if (!values.reason || values.reason.trim().length < 10) {
      messageApi.error('Reason must be at least 10 characters');
      return;
    }
    await onConfirm(values.reason);
    form.resetFields();
  };

  const handleCancel = () => {
    form.resetFields();
    onClose();
  };

  const calculateTotalCost = () => {
    if (!request?.parts) return 0;
    return request.parts.reduce((sum, part) => sum + ((part.price || 0) * (part.quantity || 0)), 0);
  };

  return (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ExclamationCircleOutlined style={{ color: '#F59E0B', fontSize: '20px' }} />
          <span>Refund Approved Request</span>
        </div>
      }
      open={open}
      onCancel={handleCancel}
      onOk={() => form.submit()}
      okText="Refund Request"
      cancelText="Cancel"
      okButtonProps={{ 
        danger: true, 
        loading: loading,
        style: { background: '#EF4444', borderColor: '#EF4444' }
      }}
      width={600}
    >
      <Alert
        message="Warning: This action will restore inventory"
        description={
          <div>
            <p style={{ marginBottom: '8px' }}>
              Refunding this request will:
            </p>
            <ul style={{ marginBottom: 0, paddingLeft: '20px' }}>
              <li>Change the request status from <strong>Approved</strong> to <strong>Refunded</strong></li>
              <li>Restore all parts quantities back to the inventory</li>
              <li>Record this action in the audit trail</li>
              <li>Notify the mechanic about the refund</li>
            </ul>
          </div>
        }
        type="warning"
        showIcon
        style={{ marginBottom: '16px' }}
      />

      {request && (
        <div style={{ 
          padding: '12px', 
          background: '#F9FAFB', 
          borderRadius: '8px', 
          marginBottom: '16px',
          border: '1px solid #E5E7EB'
        }}>
          <div style={{ marginBottom: '8px' }}>
            <strong>Request Details:</strong>
          </div>
          <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>
            <div>Mechanic: <strong>{request.mechanicName || 'Unknown'}</strong></div>
            <div>Customer: <strong>{request.customerName || 'N/A'}</strong></div>
            <div>Parts Count: <strong>{request.parts?.length || 0} items</strong></div>
            <div>Total Amount: <strong>₱{calculateTotalCost().toLocaleString()}</strong></div>
          </div>
        </div>
      )}

      {request?.parts && request.parts.length > 0 && (
        <div style={{ 
          padding: '12px', 
          background: '#FEF3C7', 
          borderRadius: '8px', 
          marginBottom: '16px',
          border: '1px solid #FCD34D'
        }}>
          <div style={{ marginBottom: '8px', fontSize: '0.875rem', fontWeight: 600, color: '#92400E' }}>
            Parts to be restored to inventory:
          </div>
          {request.parts.map((part, index) => (
            <div key={index} style={{ fontSize: '0.875rem', color: '#78350F', marginBottom: '4px' }}>
              • {part.name}: <strong>+{part.quantity}</strong> units
            </div>
          ))}
        </div>
      )}

      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
      >
        <Form.Item
          label="Reason for Refund"
          name="reason"
          rules={[
            { required: true, message: 'Please provide a reason for the refund' },
            { min: 10, message: 'Reason must be at least 10 characters' }
          ]}
        >
          <TextArea
            rows={4}
            placeholder="Explain why this approved request is being refunded (e.g., incorrect parts, customer cancellation, parts defective, etc.)..."
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default RefundRequestModal;
