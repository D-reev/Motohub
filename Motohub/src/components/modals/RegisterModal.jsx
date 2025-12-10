import React, { useState } from 'react';
import { Modal, Form, Input, Button, message, Alert, Upload } from 'antd';
import { UserOutlined, LockOutlined, ExclamationCircleOutlined, PhoneOutlined, HomeOutlined, MailOutlined, UploadOutlined } from '@ant-design/icons';
import './Modal.css';
import { registerWithUsername } from '../../utils/auth';
import TermsOfServiceModal from './TermsOfServiceModal';

export default function RegisterModal({ open, onClose, onSuccess, onSwitchToLogin, onError }) {
  const [form] = Form.useForm();
  const [isLoading, setIsLoading] = useState(false);
  const [showTOS, setShowTOS] = useState(false);
  const [pendingRegistration, setPendingRegistration] = useState(null);
  const [driversLicenseFile, setDriversLicenseFile] = useState(null);
  const [fileList, setFileList] = useState([]);
  const [errorAlert, setErrorAlert] = useState(null);

  const handleFormSubmit = async (values) => {
    // Validate driver's license upload
    if (!driversLicenseFile) {
      message.error('Please upload your driver\'s license');
      return;
    }

    // Store the registration data and show TOS modal
    const registrationData = {
      firstName: values.firstName.trim(),
      middleName: values.middleName?.trim() || '',
      lastName: values.lastName.trim(),
      username: values.username.trim().toLowerCase(),
      password: values.password,
      role: 'user',
      address: values.address?.trim() || '',
      city: values.city?.trim() || '',
      postalCode: values.postalCode?.trim() || '',
      phoneNumber: values.phoneNumber?.trim() || '',
      googleEmail: values.googleEmail?.trim() || '',
      driversLicenseFile: driversLicenseFile
    };
    console.log('Registration data prepared:', registrationData);
    setPendingRegistration(registrationData);
    setShowTOS(true);
  };

  const handleTOSAccept = async () => {
    if (!pendingRegistration) {
      console.error('No pending registration data');
      return;
    }
    
    console.log('TOS accepted, starting registration...');
    setIsLoading(true);
    try {
      const result = await registerWithUsername(pendingRegistration);
      console.log('Registration successful:', result);

      // Close modals and reset state
      form.resetFields();
      setPendingRegistration(null);
      setShowTOS(false);
      setDriversLicenseFile(null);
      setFileList([]);
      setIsLoading(false);
      
      // Show success message with verification info
      Modal.success({
        title: 'Registration Successful!',
        content: (
          <div>
            <p style={{ marginBottom: '12px' }}>
              Your account has been created successfully and is pending verification.
            </p>
            <div style={{ padding: '12px', background: '#fff7e6', borderRadius: '8px' }}>
              <p style={{ margin: 0, fontWeight: 600 }}>Next Steps:</p>
              <ul style={{ margin: '8px 0 0 0', paddingLeft: '20px' }}>
                <li>An administrator will review your driver's license</li>
                <li>You will receive verification within 24-48 hours</li>
                <li>Once approved, you can log in to your account</li>
                <li>You may now close this dialog</li>
              </ul>
            </div>
          </div>
        ),
        okText: 'Close',
        centered: true,
        okButtonProps: {
          style: {
            background: 'linear-gradient(135deg, #FFC300, #FFD54F)',
            borderColor: '#FFC300',
            color: '#000',
            fontWeight: 600
          }
        },
        onOk: () => {
          // Just close the registration modal, don't call onSuccess
          if (onClose) onClose();
        }
      });
      
    } catch (err) {
      console.error('Registration error:', err);
      setShowTOS(false);
      setIsLoading(false);
      
      if (typeof onError === 'function') onError(err);
      
      let errorMessage = 'Registration failed';
      let tips = [];
      
      if (err?.code === 'auth/email-already-in-use') {
        errorMessage = 'This username is already taken.';
        tips = [
          'Try a different username',
          'If this is your account, use "Login here" below',
          'Usernames must be unique across all users'
        ];
      } else if (err?.code === 'auth/weak-password') {
        errorMessage = 'Password is too weak.';
        tips = [
          'Use at least 8 characters',
          'Include a mix of letters and numbers',
          'Consider adding special characters'
        ];
      } else if (err?.code === 'auth/invalid-email') {
        errorMessage = 'Invalid username format.';
        tips = [
          'Use only lowercase letters (a-z)',
          'Numbers (0-9) are allowed',
          'You can use dots (.), underscores (_), or hyphens (-)',
          'No spaces or special characters'
        ];
      } else if (err?.message) {
        errorMessage = err.message;
      }
      
      // Set error alert
      setErrorAlert({ message: errorMessage, tips });
      
      // Show error in a modal
      Modal.error({
        title: 'Registration Failed',
        icon: <ExclamationCircleOutlined />,
        content: (
          <div>
            <p>{errorMessage}</p>
            {tips.length > 0 && (
              <div style={{ marginTop: '12px', padding: '12px', background: '#fff7e6', borderRadius: '8px' }}>
                <strong>Tips:</strong>
                <ul style={{ margin: '8px 0 0 0', paddingLeft: '20px' }}>
                  {tips.map((tip, index) => (
                    <li key={index}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ),
        okText: 'Got it',
        centered: true,
        okButtonProps: {
          style: {
            background: 'linear-gradient(135deg, #FFC300, #FFD54F)',
            borderColor: '#FFC300',
            color: '#000',
            fontWeight: 600
          }
        }
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleTOSDecline = () => {
    setShowTOS(false);
    setPendingRegistration(null);
    message.info('Registration cancelled. You must accept the Terms of Service to create an account.');
  };

  const handleRegister = (values) => {
    // Show TOS modal after form validation passes
    handleFormSubmit(values);
  };

  const handleCancel = () => {
    form.resetFields();
    setPendingRegistration(null);
    setShowTOS(false);
    setDriversLicenseFile(null);
    setFileList([]);
    setErrorAlert(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      title="Create Account"
      onCancel={handleCancel}
      footer={null}
      width={600}
      centered
      maskClosable={!isLoading}
      styles={{
        body: { maxHeight: 'calc(90vh - 120px)', overflowY: 'auto', paddingRight: '8px' }
      }}
    >
      <style>{`
        .ant-modal-header {
          background: linear-gradient(135deg, #FFC300, #FFD54F);
        }
        .ant-modal-title {
          color: #000 !important;
          font-weight: 700;
          font-size: 18px;
          text-align: center;
        }
        .ant-input:hover,
        .ant-input:focus,
        .ant-input-focused,
        .ant-input-password:hover,
        .ant-input-password:focus {
          border-color: #FFC300 !important;
        }
        .ant-input-affix-wrapper:hover,
        .ant-input-affix-wrapper:focus,
        .ant-input-affix-wrapper-focused {
          border-color: #FFC300 !important;
        }
        .ant-input-affix-wrapper:focus,
        .ant-input-affix-wrapper-focused {
          box-shadow: 0 0 0 2px rgba(255, 195, 0, 0.1) !important;
          outline: none !important;
        }
        .register-cancel-btn {
          height: 42px;
          border-radius: 8px;
          border-color: #FFC300 !important;
          color: #FFC300 !important;
          background: transparent !important;
        }
        .register-cancel-btn:hover:not(:disabled) {
          border-color: #FFD54F !important;
          color: #FFD54F !important;
          background: transparent !important;
        }
        .register-submit-btn {
          height: 42px;
          border-radius: 8px;
          background: linear-gradient(135deg, #FFC300, #FFD54F) !important;
          border-color: #FFC300 !important;
          color: #000 !important;
          font-weight: 600;
        }
        .register-submit-btn:hover:not(:disabled) {
          background: linear-gradient(135deg, #FFD54F, #FFEB3B) !important;
          border-color: #FFD54F !important;
        }
      `}</style>

      {errorAlert && (
        <Alert
          message={errorAlert.message}
          description={
            errorAlert.tips && errorAlert.tips.length > 0 ? (
              <ul style={{ margin: '8px 0 0 0', paddingLeft: '20px' }}>
                {errorAlert.tips.map((tip, index) => (
                  <li key={index}>{tip}</li>
                ))}
              </ul>
            ) : null
          }
          type="error"
          showIcon
          closable
          onClose={() => setErrorAlert(null)}
          style={{ marginBottom: '16px' }}
        />
      )}

      <Form
        form={form}
        layout="vertical"
        onFinish={handleRegister}
      >
        {/* Personal Information Section */}
        <div style={{ marginBottom: '16px' }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: 600, color: '#333' }}>
            Personal Information
          </h4>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <Form.Item
            label="First Name"
            name="firstName"
            rules={[
              { required: true, message: 'Please enter your first name' },
              { pattern: /^[A-Za-z\s'-]{2,}$/, message: 'Invalid name format' }
            ]}
          >
            <Input placeholder="Enter first name" size="large" />
          </Form.Item>

          <Form.Item
            label="Last Name"
            name="lastName"
            rules={[
              { required: true, message: 'Please enter your last name' },
              { pattern: /^[A-Za-z\s'-]{2,}$/, message: 'Invalid name format' }
            ]}
          >
            <Input placeholder="Enter last name" size="large" />
          </Form.Item>
        </div>

        <Form.Item
          label="Middle Name (optional)"
          name="middleName"
          rules={[
            {
              pattern: /^[a-zA-Z\s.\-]*$/,
              message: 'Middle name can only contain letters, spaces, periods (.), and hyphens'
            }
          ]}
        >
          <Input placeholder="Enter middle name" size="large" />
        </Form.Item>

        {/* Address Section */}
        <div style={{ marginTop: '20px', marginBottom: '12px' }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: 600, color: '#333' }}>
            Address Information
          </h4>
        </div>

        <Form.Item
          label="Address"
          name="address"
          rules={[
            { required: true, message: 'Please enter your address' }
          ]}
        >
          <Input 
            prefix={<HomeOutlined />}
            placeholder="Street address, building, unit number" 
            size="large" 
          />
        </Form.Item>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <Form.Item
            label="City"
            name="city"
            rules={[
              { required: true, message: 'Please enter your city' }
            ]}
          >
            <Input placeholder="Enter city" size="large" />
          </Form.Item>

          <Form.Item
            label="Postal Code"
            name="postalCode"
            rules={[
              { required: true, message: 'Please enter postal code' },
              { pattern: /^\d{4}$/, message: 'Enter a valid 4-digit postal code' }
            ]}
          >
            <Input placeholder="e.g., 1000" size="large" maxLength={4} />
          </Form.Item>
        </div>

        <Form.Item
          label="Mobile Number"
          name="phoneNumber"
          rules={[
            { required: true, message: 'Please enter your mobile number' },
            { pattern: /^[0-9]{10,11}$/, message: 'Enter a valid 10-11 digit mobile number' }
          ]}
        >
          <Input 
            prefix={<PhoneOutlined />}
            placeholder="e.g., 09171234567" 
            size="large" 
          />
        </Form.Item>

        {/* Account Information Section */}
        <div style={{ marginTop: '20px', marginBottom: '12px' }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: 600, color: '#333' }}>
            Account Information
          </h4>
        </div>

        <Form.Item
          label="Username"
          name="username"
          rules={[
            { required: true, message: 'Please enter a username' },
            { min: 4, message: 'Must be at least 4 characters' },
            { pattern: /^[a-z0-9._-]+$/, message: 'Use lowercase letters, numbers, . _ or -' }
          ]}
        >
          <Input 
            prefix={<UserOutlined />} 
            placeholder="Enter username" 
            size="large"
          />
        </Form.Item>

        <Form.Item
          label="Password"
          name="password"
          rules={[
            { required: true, message: 'Please enter a password' },
            { min: 8, message: 'Must be at least 8 characters' }
          ]}
          extra="Must be at least 8 characters"
        >
          <Input.Password 
            prefix={<LockOutlined />} 
            placeholder="Enter password" 
            size="large"
          />
        </Form.Item>

        <Form.Item
          label="Google Email (Gmail) - Optional"
          name="googleEmail"
          rules={[
            { type: 'email', message: 'Please enter a valid email address' }
          ]}
        >
          <Input 
            prefix={<MailOutlined />}
            placeholder="your.email@gmail.com" 
            size="large"
          />
        </Form.Item>

        {/* Driver's License Upload */}
        <div style={{ marginTop: '20px', marginBottom: '12px' }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: 600, color: '#333' }}>
            Verification Document
          </h4>
        </div>

        <Form.Item
          label="Driver's License"
          required
          extra="Upload a clear photo of your driver's license (front side). Accepted formats: JPG, PNG. Max size: 5MB"
        >
          <Upload
            listType="picture-card"
            fileList={fileList}
            beforeUpload={(file) => {
              // Validate file type
              const isImage = file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/jpg';
              if (!isImage) {
                message.error('You can only upload JPG/PNG files!');
                return Upload.LIST_IGNORE;
              }
              
              // Validate file size (5MB)
              const isLt5M = file.size / 1024 / 1024 < 5;
              if (!isLt5M) {
                message.error('Image must be smaller than 5MB!');
                return Upload.LIST_IGNORE;
              }

              // Store the file
              setDriversLicenseFile(file);
              setFileList([file]);
              
              // Prevent auto upload
              return false;
            }}
            onRemove={() => {
              setDriversLicenseFile(null);
              setFileList([]);
            }}
            maxCount={1}
          >
            {fileList.length === 0 && (
              <div>
                <UploadOutlined style={{ fontSize: '24px', color: '#FFC300' }} />
                <div style={{ marginTop: 8 }}>Upload License</div>
              </div>
            )}
          </Upload>
        </Form.Item>

        <Alert
          message="Important: Gmail Account"
          description="If you don't provide a Gmail address, password recovery via 'Forgot Password' will not be available. You can add it later in your profile settings."
          type="warning"
          showIcon
          style={{ marginBottom: '20px' }}
        />

        <Alert
          message="Account Verification Required"
          description="Your account will be pending verification by an administrator. You will be able to log in once your driver's license has been verified and approved."
          type="info"
          showIcon
          style={{ marginBottom: '20px' }}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
          <Button 
            className="register-cancel-btn"
            onClick={handleCancel}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button 
            type="primary"
            className="register-submit-btn"
            htmlType="submit"
            loading={isLoading}
          >
            Register
          </Button>
        </div>

        <div style={{ textAlign: 'center', marginTop: '16px', fontSize: '14px' }}>
          Already have an account?{' '}
          <span 
            onClick={() => {
              handleCancel();
              if (onSwitchToLogin) onSwitchToLogin();
            }}
            style={{ 
              color: '#FFC300', 
              cursor: 'pointer',
              fontWeight: 600
            }}
            onMouseEnter={(e) => e.target.style.color = '#FFD54F'}
            onMouseLeave={(e) => e.target.style.color = '#FFC300'}
          >
            Login here
          </span>
        </div>
      </Form>

      {/* Terms of Service Modal */}
      <TermsOfServiceModal
        open={showTOS}
        onAccept={handleTOSAccept}
        onDecline={handleTOSDecline}
        isLoading={isLoading}
      />
    </Modal>
  );
}