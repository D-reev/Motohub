import React, { useState, useEffect } from 'react';
import { Modal, Form, Input, InputNumber, Button, App, Table, Popconfirm } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { doc, getDoc, updateDoc, getFirestore } from 'firebase/firestore';
import { trackRequestEdit } from '../../utils/requestHistory';

const { TextArea } = Input;

const AdminEditRequestModal = ({ open, onClose, request, onSuccess, user }) => {
  const { message: messageApi } = App.useApp();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [parts, setParts] = useState([]);
  const [editingKey, setEditingKey] = useState('');
  const db = getFirestore();

  useEffect(() => {
    if (open && request) {
      // Initialize parts from request
      const initialParts = request.parts?.map((part, index) => ({
        key: index,
        name: part.name || '',
        quantity: part.quantity || 0,
        price: part.price || 0,
        workPerformed: part.workPerformed || ''
      })) || [];
      setParts(initialParts);
      form.setFieldsValue({
        notes: request.notes || '',
        reason: ''
      });
    }
  }, [open, request, form]);

  const handleAddPart = () => {
    const newPart = {
      key: Date.now(),
      name: '',
      quantity: 1,
      price: 0,
      workPerformed: ''
    };
    setParts([...parts, newPart]);
  };

  const handleDeletePart = (key) => {
    setParts(parts.filter(part => part.key !== key));
  };

  const handlePartChange = (key, field, value) => {
    setParts(parts.map(part => 
      part.key === key ? { ...part, [field]: value } : part
    ));
  };

  const handleSubmit = async (values) => {
    if (!values.reason || values.reason.trim() === '') {
      messageApi.error('Please provide a reason for this change');
      return;
    }

    if (parts.length === 0) {
      messageApi.error('Request must have at least one part');
      return;
    }

    // Validate all parts have required fields
    const invalidParts = parts.filter(p => !p.name || !p.quantity || p.quantity <= 0);
    if (invalidParts.length > 0) {
      messageApi.error('All parts must have a name and quantity greater than 0');
      return;
    }

    setLoading(true);
    try {
      const requestRef = doc(db, 'partRequests', request.id);
      
      // Get current data for tracking
      const requestSnap = await getDoc(requestRef);
      const oldData = requestSnap.data();
      
      // Prepare new parts data (remove key property)
      const newPartsData = parts.map(({ key, ...part }) => part);
      
      const newData = {
        ...oldData,
        parts: newPartsData,
        notes: values.notes || '',
        lastModified: new Date(),
        isModified: true,
        lastModifiedBy: user?.displayName || user?.email
      };
      
      // Update the request
      await updateDoc(requestRef, {
        parts: newPartsData,
        notes: values.notes || '',
        lastModified: new Date(),
        isModified: true,
        lastModifiedBy: user?.displayName || user?.email
      });
      
      // Track the change in history
      await trackRequestEdit(
        request.id,
        user?.uid,
        user?.displayName || user?.email,
        oldData,
        newData,
        values.reason
      );
      
      messageApi.success('Request updated successfully');
      onSuccess?.();
      onClose();
    } catch (error) {
      console.error('Error updating request:', error);
      messageApi.error('Failed to update request');
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    {
      title: 'Part Name',
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <Input
          value={text}
          onChange={(e) => handlePartChange(record.key, 'name', e.target.value)}
          placeholder="Enter part name"
        />
      )
    },
    {
      title: 'Quantity',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 120,
      render: (text, record) => (
        <InputNumber
          min={1}
          value={text}
          onChange={(value) => handlePartChange(record.key, 'quantity', value)}
          style={{ width: '100%' }}
        />
      )
    },
    {
      title: 'Price',
      dataIndex: 'price',
      key: 'price',
      width: 120,
      render: (text, record) => (
        <InputNumber
          min={0}
          prefix="₱"
          value={text}
          onChange={(value) => handlePartChange(record.key, 'price', value)}
          style={{ width: '100%' }}
        />
      )
    },
    {
      title: 'Work Performed',
      dataIndex: 'workPerformed',
      key: 'workPerformed',
      render: (text, record) => (
        <Input
          value={text}
          onChange={(e) => handlePartChange(record.key, 'workPerformed', e.target.value)}
          placeholder="Describe work performed"
        />
      )
    },
    {
      title: 'Action',
      key: 'action',
      width: 80,
      render: (_, record) => (
        <Popconfirm
          title="Delete this part?"
          onConfirm={() => handleDeletePart(record.key)}
          okText="Yes"
          cancelText="No"
        >
          <Button 
            type="text" 
            danger 
            icon={<DeleteOutlined />}
          />
        </Popconfirm>
      )
    }
  ];

  const totalAmount = parts.reduce((sum, part) => sum + (part.price * part.quantity), 0);

  return (
    <Modal
      title="Edit Parts Request"
      open={open}
      onCancel={onClose}
      footer={null}
      width={1000}
      destroyOnClose
    >
      <div style={{ marginBottom: '1rem', padding: '1rem', background: '#FEF3C7', borderRadius: '8px', borderLeft: '4px solid #FBBF24' }}>
        <p style={{ margin: 0, fontSize: '0.875rem', color: '#78350F' }}>
          <strong>Important:</strong> Changes to this request will be tracked in the audit trail. 
          You must provide a reason for any modifications. Only pending requests can be edited.
        </p>
      </div>

      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
      >
        <div style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>Parts</h3>
            <Button 
              type="dashed" 
              onClick={handleAddPart}
              icon={<PlusOutlined />}
            >
              Add Part
            </Button>
          </div>
          
          <Table
            dataSource={parts}
            columns={columns}
            pagination={false}
            size="small"
            bordered
            scroll={{ x: 800 }}
            footer={() => (
              <div style={{ textAlign: 'right', fontWeight: 600, fontSize: '1rem' }}>
                Total: ₱{totalAmount.toLocaleString()}
              </div>
            )}
          />
        </div>

        <Form.Item
          label="Request Notes"
          name="notes"
        >
          <TextArea 
            rows={3}
            placeholder="Add any notes about this request..."
          />
        </Form.Item>

        <Form.Item
          label="Reason for Change"
          name="reason"
          rules={[
            { required: true, message: 'Please provide a reason for this change' },
            { min: 10, message: 'Reason must be at least 10 characters' }
          ]}
        >
          <TextArea 
            rows={3}
            placeholder="Explain why you are modifying this request (required for audit trail)..."
          />
        </Form.Item>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
          <Button onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button 
            type="primary"
            htmlType="submit"
            loading={loading}
            style={{ background: '#FBBF24', borderColor: '#FBBF24' }}
          >
            Save Changes
          </Button>
        </div>
      </Form>
    </Modal>
  );
};

export default AdminEditRequestModal;
