import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import Loading from '../components/Loading.jsx';
import { 
  collection, 
  getDocs, 
  getFirestore,
  query,
  where
} from 'firebase/firestore';
import { 
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { 
  TrendingUp,
  Package,
  Wrench,
  Calendar,
  Award,
  AlertCircle,
  Lightbulb
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getUserRole } from '../utils/auth.js';
import AdminSidebar from '../components/AdminSidebar.jsx';
import SuperAdminSidebar from '../components/SuperAdminSidebar.jsx';
import ProfileModal from '../components/modals/ProfileModal.jsx';
import NavigationBar from "../components/NavigationBar.jsx";
import '../css/DecisionSupport.css';

const COLORS = ['#FBBF24', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444', '#EC4899', '#14B8A6'];

export default function DecisionSupport() {
  const { user } = useAuth();
  const { sidebarOpen } = useSidebar();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [periodFilter, setPeriodFilter] = useState('month'); // 'week', 'month', 'quarter', 'year'
  const [dssData, setDssData] = useState({
    frequentlyUsedMaterials: [],
    profitableServices: [],
    currentStock: [],
    monthlyTrends: [],
    suggestions: []
  });
  const db = getFirestore();

  useEffect(() => {
    checkUserAccess();
  }, [user]);

  useEffect(() => {
    if (!loading && user) {
      fetchDSSData();
    }
  }, [periodFilter]);

  const checkUserAccess = async () => {
    if (!user) {
      navigate("/login");
      return;
    }

    try {
      const userRole = await getUserRole(user.uid);
      if (userRole !== 'admin' && userRole !== 'superadmin') {
        navigate("/login");
        return;
      }
      
      await fetchDSSData();
      setLoading(false);
    } catch (error) {
      console.error('Error checking user role:', error);
      setError('Access verification failed');
      setLoading(false);
    }
  };

  const getPeriodDates = () => {
    const now = new Date();
    let startDate = new Date();
    
    switch(periodFilter) {
      case 'week':
        startDate.setDate(now.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(now.getMonth() - 1);
        break;
      case 'quarter':
        startDate.setMonth(now.getMonth() - 3);
        break;
      case 'year':
        startDate.setFullYear(now.getFullYear() - 1);
        break;
      default:
        startDate.setMonth(now.getMonth() - 1);
    }
    
    return { startDate, endDate: now };
  };

  const fetchDSSData = async () => {
    try {
      const { startDate, endDate } = getPeriodDates();

      // Fetch all inventory for current stock analysis
      const inventorySnapshot = await getDocs(collection(db, 'inventory'));
      const allInventory = inventorySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Current stock - all products with quantity only
      const currentStock = allInventory
        .map(item => ({
          name: item.name.length > 25 ? item.name.substring(0, 25) + '...' : item.name,
          fullName: item.name,
          quantity: item.quantity || 0,
          category: item.category || 'Uncategorized',
          reorderLevel: item.reorderLevel || item.minStock || 10
        }))
        .sort((a, b) => a.name.localeCompare(b.name));

      // Fetch all part requests for frequently used materials
      const requestsSnapshot = await getDocs(collection(db, 'partRequests'));
      const allRequests = requestsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt ? new Date(doc.data().createdAt) : new Date()
      }));

      // Filter by period
      const periodRequests = allRequests.filter(req => 
        req.createdAt >= startDate && req.createdAt <= endDate
      );

      // Analyze frequently used materials
      const materialUsage = {};
      periodRequests.forEach(req => {
        if (req.parts && Array.isArray(req.parts)) {
          req.parts.forEach(part => {
            const partName = part.name || 'Unknown';
            if (!materialUsage[partName]) {
              materialUsage[partName] = {
                name: partName,
                totalQuantity: 0,
                requestCount: 0
              };
            }
            materialUsage[partName].totalQuantity += part.quantity || 1;
            materialUsage[partName].requestCount += 1;
          });
        }
      });

      const frequentlyUsedMaterials = Object.values(materialUsage)
        .sort((a, b) => b.totalQuantity - a.totalQuantity)
        .slice(0, 15)
        .map((item, index) => ({
          rank: index + 1,
          name: item.name.length > 25 ? item.name.substring(0, 25) + '...' : item.name,
          fullName: item.name,
          quantity: item.totalQuantity,
          requests: item.requestCount
        }));

      // Fetch all service reports for profitable services analysis
      const usersSnapshot = await getDocs(collection(db, 'users'));
      const serviceTypeCount = {};
      let totalServices = 0;

      for (const userDoc of usersSnapshot.docs) {
        const carsSnapshot = await getDocs(collection(db, 'users', userDoc.id, 'cars'));
        
        for (const carDoc of carsSnapshot.docs) {
          const servicesSnapshot = await getDocs(
            collection(db, 'users', userDoc.id, 'cars', carDoc.id, 'serviceHistory')
          );
          
          servicesSnapshot.docs.forEach(serviceDoc => {
            const serviceData = serviceDoc.data();
            const serviceDate = serviceData.timestamp?.toDate?.() || serviceData.date?.toDate?.() || new Date();
            
            if (serviceDate >= startDate && serviceDate <= endDate) {
              const serviceType = serviceData.serviceType || serviceData.type || 'General Service';
              if (!serviceTypeCount[serviceType]) {
                serviceTypeCount[serviceType] = {
                  name: serviceType,
                  count: 0
                };
              }
              serviceTypeCount[serviceType].count += 1;
              totalServices += 1;
            }
          });
        }
      }

      const profitableServices = Object.values(serviceTypeCount)
        .sort((a, b) => b.count - a.count)
        .slice(0, 10)
        .map((item, index) => ({
          rank: index + 1,
          name: item.name.length > 30 ? item.name.substring(0, 30) + '...' : item.name,
          fullName: item.name,
          count: item.count,
          percentage: totalServices > 0 ? ((item.count / totalServices) * 100).toFixed(1) : 0
        }));

      // Monthly trends for the last 12 months
      const monthlyData = {};
      const last12Months = [];
      for (let i = 11; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthKey = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        last12Months.push(monthKey);
        monthlyData[monthKey] = {
          month: monthKey,
          services: 0,
          partsRequests: 0
        };
      }

      // Count services by month
      for (const userDoc of usersSnapshot.docs) {
        const carsSnapshot = await getDocs(collection(db, 'users', userDoc.id, 'cars'));
        
        for (const carDoc of carsSnapshot.docs) {
          const servicesSnapshot = await getDocs(
            collection(db, 'users', userDoc.id, 'cars', carDoc.id, 'serviceHistory')
          );
          
          servicesSnapshot.docs.forEach(serviceDoc => {
            const serviceData = serviceDoc.data();
            const serviceDate = serviceData.timestamp?.toDate?.() || serviceData.date?.toDate?.();
            if (serviceDate) {
              const monthKey = serviceDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
              if (monthlyData[monthKey]) {
                monthlyData[monthKey].services += 1;
              }
            }
          });
        }
      }

      // Count part requests by month
      allRequests.forEach(req => {
        const monthKey = req.createdAt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        if (monthlyData[monthKey]) {
          monthlyData[monthKey].partsRequests += 1;
        }
      });

      const monthlyTrends = last12Months.map(month => monthlyData[month]);

      // Generate intelligent suggestions
      const suggestions = generateSuggestions(
        frequentlyUsedMaterials,
        profitableServices,
        currentStock,
        periodRequests
      );

      setDssData({
        frequentlyUsedMaterials,
        profitableServices,
        currentStock,
        monthlyTrends,
        suggestions
      });

    } catch (error) {
      console.error('Error fetching DSS data:', error);
      setError('Failed to load decision support data');
    }
  };

  const generateSuggestions = (materials, services, stock, requests) => {
    const suggestions = [];

    // Low stock suggestions
    const lowStockItems = stock.filter(item => item.quantity <= item.reorderLevel);
    if (lowStockItems.length > 0) {
      suggestions.push({
        type: 'warning',
        icon: <AlertCircle size={20} />,
        title: 'Low Stock Alert',
        message: `${lowStockItems.length} items are at or below reorder level. Consider restocking: ${lowStockItems.slice(0, 3).map(i => i.name).join(', ')}${lowStockItems.length > 3 ? '...' : ''}`
      });
    }

    // High demand materials suggestion
    if (materials.length > 0) {
      const topMaterial = materials[0];
      const stockItem = stock.find(s => s.fullName === topMaterial.fullName);
      if (stockItem && stockItem.quantity < topMaterial.quantity * 2) {
        suggestions.push({
          type: 'recommendation',
          icon: <Package size={20} />,
          title: 'High Demand Material',
          message: `"${topMaterial.fullName}" is frequently requested (${topMaterial.quantity} units). Current stock: ${stockItem.quantity}. Consider increasing inventory.`
        });
      }
    }

    // Popular services suggestion
    if (services.length > 0 && services[0].percentage > 30) {
      suggestions.push({
        type: 'insight',
        icon: <Award size={20} />,
        title: 'Popular Service',
        message: `"${services[0].fullName}" accounts for ${services[0].percentage}% of all services. Consider specializing or promoting this service.`
      });
    }

    // Service diversity suggestion
    if (services.length > 0 && services.length < 5) {
      suggestions.push({
        type: 'opportunity',
        icon: <Wrench size={20} />,
        title: 'Service Diversity',
        message: `Only ${services.length} different service types recorded. Consider expanding service offerings to attract more customers.`
      });
    }

    // Inventory optimization
    const overStockedItems = stock.filter(item => item.quantity > item.reorderLevel * 5);
    if (overStockedItems.length > 0) {
      suggestions.push({
        type: 'optimization',
        icon: <TrendingUp size={20} />,
        title: 'Inventory Optimization',
        message: `${overStockedItems.length} items have excess stock (5x reorder level). Consider reducing reorder quantities for: ${overStockedItems.slice(0, 2).map(i => i.name).join(', ')}`
      });
    }

    return suggestions.slice(0, 5); // Limit to 5 suggestions
  };

  if (loading) {
    return <Loading text="Loading Decision Support System" />;
  }

  if (error) {
    return <div className="error">{error}</div>;
  }

  return (
    <div className={`dashboard-container dss-page${!sidebarOpen ? ' sidebar-collapsed' : ''}`}> 
      {user?.role === 'superadmin' ? (
        <SuperAdminSidebar />
      ) : (
        <AdminSidebar />
      )}
      <div className={`main-content${!sidebarOpen ? ' expanded' : ''}`}> 
        <NavigationBar
          title="Decision Support System"
          userRole={user?.role || 'admin'}
          userName={user?.displayName || 'Admin'}
          userEmail={user?.email || ''}
          onProfileClick={() => setProfileOpen(true)}
        />
        <div className="content-area">
          {/* Period Filter */}
          <div className="dss-filter-container">
            <div className="filter-label">
              <Calendar size={18} />
              <span>Analysis Period:</span>
            </div>
            <div className="filter-buttons">
              <button 
                className={`filter-btn ${periodFilter === 'week' ? 'active' : ''}`}
                onClick={() => setPeriodFilter('week')}
              >
                Last Week
              </button>
              <button 
                className={`filter-btn ${periodFilter === 'month' ? 'active' : ''}`}
                onClick={() => setPeriodFilter('month')}
              >
                Last Month
              </button>
              <button 
                className={`filter-btn ${periodFilter === 'year' ? 'active' : ''}`}
                onClick={() => setPeriodFilter('year')}
              >
                Last Year
              </button>
            </div>
          </div>

          {/* Intelligent Suggestions */}
          {dssData.suggestions.length > 0 && (
            <div className="suggestions-container">
              <h3 className="suggestions-title">
                <Lightbulb size={20} />
                Recommendations
              </h3>
              <div className="suggestions-grid">
                {dssData.suggestions.map((suggestion, index) => (
                  <div key={index} className={`suggestion-card ${suggestion.type}`}>
                    <div className="suggestion-icon">{suggestion.icon}</div>
                    <div className="suggestion-content">
                      <h4>{suggestion.title}</h4>
                      <p>{suggestion.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Charts Grid */}
          <div className="dss-charts-grid">
            {/* Frequently Used Materials */}
            <div className="chart-card full-width">
              <div className="chart-header">
                <div className="chart-title-group">
                  <Package size={20} color="#3B82F6" />
                  <h3>Frequently Used Materials</h3>
                </div>
                <span className="chart-badge">Ranked by Usage</span>
              </div>
              <div className="chart-content">
                {dssData.frequentlyUsedMaterials.length > 0 ? (
                  <ResponsiveContainer width="100%" height={400}>
                    <BarChart 
                      data={dssData.frequentlyUsedMaterials} 
                      layout="vertical"
                      margin={{ top: 5, right: 30, left: 150, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                      <XAxis type="number" stroke="#6B7280" style={{ fontSize: '12px' }} />
                      <YAxis 
                        type="category" 
                        dataKey="name" 
                        stroke="#6B7280" 
                        style={{ fontSize: '12px' }}
                        width={140}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          background: '#fff', 
                          border: '1px solid #E5E7EB',
                          borderRadius: '8px',
                          boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                        }}
                        formatter={(value, name, props) => {
                          if (name === 'quantity') return [value, 'Total Quantity Used'];
                          return [value, name];
                        }}
                      />
                      <Legend />
                      <Bar 
                        dataKey="quantity" 
                        fill="#3B82F6" 
                        name="Total Quantity"
                        radius={[0, 8, 8, 0]}
                      >
                        {dssData.frequentlyUsedMaterials.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="no-data-message">
                    <Package size={48} color="#D1D5DB" />
                    <p>No materials data available</p>
                  </div>
                )}
              </div>
            </div>

            {/* Profitable Services */}
            <div className="chart-card">
              <div className="chart-header">
                <div className="chart-title-group">
                  <Award size={20} color="#10B981" />
                  <h3>Most Availed Services</h3>
                </div>
                <span className="chart-badge">Ranked by Count</span>
              </div>
              <div className="chart-content">
                {dssData.profitableServices.length > 0 ? (
                  <ResponsiveContainer width="100%" height={400}>
                    <PieChart>
                      <Pie
                        data={dssData.profitableServices}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percentage }) => `${name}: ${percentage}%`}
                        outerRadius={120}
                        fill="#8884d8"
                        dataKey="count"
                      >
                        {dssData.profitableServices.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ 
                          background: '#fff', 
                          border: '1px solid #E5E7EB',
                          borderRadius: '8px'
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="no-data-message">
                    <Award size={48} color="#D1D5DB" />
                    <p>No services data available</p>
                  </div>
                )}
              </div>
            </div>

            {/* Monthly Trends */}
            <div className="chart-card">
              <div className="chart-header">
                <div className="chart-title-group">
                  <TrendingUp size={20} color="#F59E0B" />
                  <h3>Monthly Performance Trends</h3>
                </div>
                <span className="chart-badge">Last 12 Months</span>
              </div>
              <div className="chart-content">
                <ResponsiveContainer width="100%" height={400}>
                  <LineChart data={dssData.monthlyTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis 
                      dataKey="month" 
                      stroke="#6B7280" 
                      style={{ fontSize: '11px' }}
                      angle={-45}
                      textAnchor="end"
                      height={80}
                    />
                    <YAxis stroke="#6B7280" style={{ fontSize: '12px' }} />
                    <Tooltip 
                      contentStyle={{ 
                        background: '#fff', 
                        border: '1px solid #E5E7EB',
                        borderRadius: '8px'
                      }}
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="services" 
                      stroke="#10B981" 
                      strokeWidth={3}
                      name="Services Completed"
                      dot={{ fill: '#10B981', r: 4 }}
                      activeDot={{ r: 6 }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="partsRequests" 
                      stroke="#3B82F6" 
                      strokeWidth={3}
                      name="Parts Requests"
                      dot={{ fill: '#3B82F6', r: 4 }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Current Stock Levels */}
            <div className="chart-card full-width">
              <div className="chart-header">
                <div className="chart-title-group">
                  <Package size={20} color="#8B5CF6" />
                  <h3>Current Stock Levels (All Products)</h3>
                </div>
                <span className="chart-badge">{dssData.currentStock.length} Items</span>
              </div>
              <div className="chart-content">
                {dssData.currentStock.length > 0 ? (
                  <div className="stock-table-container">
                    <table className="stock-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Product Name</th>
                          <th>Category</th>
                          <th>Current Quantity</th>
                          <th>Reorder Level</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dssData.currentStock.map((item, index) => {
                          const status = item.quantity === 0 ? 'out' : 
                                        item.quantity <= item.reorderLevel ? 'low' : 'good';
                          return (
                            <tr key={index} className={`stock-row-${status}`}>
                              <td>{index + 1}</td>
                              <td title={item.fullName}>{item.name}</td>
                              <td>{item.category}</td>
                              <td><strong>{item.quantity}</strong></td>
                              <td>{item.reorderLevel}</td>
                              <td>
                                <span className={`stock-status-badge ${status}`}>
                                  {status === 'out' ? 'Out of Stock' : 
                                   status === 'low' ? 'Low Stock' : 'In Stock'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="no-data-message">
                    <Package size={48} color="#D1D5DB" />
                    <p>No inventory data available</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} user={user} />
    </div>
  );
}
