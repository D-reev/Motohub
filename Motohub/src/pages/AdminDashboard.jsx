import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { useNavigate } from 'react-router-dom';
import Loading from '../components/Loading';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';
import { 
  TrendingUp, TrendingDown, Package, Wrench, Car, Users, 
  ChevronDown, Clock, X, AlertTriangle, CheckCircle, BarChart3
} from 'lucide-react';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, AreaChart
} from 'recharts';
import AdminSidebar from '../components/AdminSidebar';
import SuperAdminSidebar from '../components/SuperAdminSidebar';
import NavigationBar from '../components/NavigationBar';
import ProfileModal from '../components/modals/ProfileModal';
import '../css/AdminDashboard.css';

const COLORS = ['#FBBF24', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444', '#EC4899', '#14B8A6'];

export default function AdminDashboard() {
  const { sidebarOpen } = useSidebar();
  const [profileOpen, setProfileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const navigate = useNavigate();
  const db = getFirestore();
  const [selectedRequest, setSelectedRequest] = useState(null);
  
  // Filter states
  const [servicesFilter, setServicesFilter] = useState('week');
  const [mechanicFilter, setMechanicFilter] = useState('week');

  const [stats, setStats] = useState({
    totalServices: 0,
    servicesChange: 0,
    totalParts: 0,
    partsChange: 0,
    totalCustomers: 0,
    customersChange: 0,
    totalVehicles: 0,
    totalRequests: 0,
    pendingRequests: 0,
    completedServices: 0,
    lowStockParts: 0
  });

  const [recentRequests, setRecentRequests] = useState([]);
  const [topMechanics, setTopMechanics] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [expandedMobileCards, setExpandedMobileCards] = useState([]);
  const [shopReviews, setShopReviews] = useState([]);
  const [inventoryStats, setInventoryStats] = useState({
    totalValue: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    topCategories: []
  });
  
  // Chart data states
  const [servicesChartData, setServicesChartData] = useState([]);
  const [mechanicChartData, setMechanicChartData] = useState([]);
  
  // Raw data for filter processing
  const [allServiceDates, setAllServiceDates] = useState([]);
  const [allRequests, setAllRequests] = useState([]);
  const [allMechanics, setAllMechanics] = useState([]);

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Get current date and time periods for comparison
      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

      // Fetch all users
      const usersSnapshot = await getDocs(collection(db, 'users'));
      const users = usersSnapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate?.() || new Date(0)
      }));
      
      // Filter only customers (users with role 'user')
      const customers = users.filter(u => u.role === 'user');
      const customersThisMonth = customers.filter(u => u.createdAt >= thirtyDaysAgo).length;
      const customersLastMonth = customers.filter(u => u.createdAt >= sixtyDaysAgo && u.createdAt < thirtyDaysAgo).length;
      const customerGrowth = customersLastMonth > 0 
        ? parseFloat(((customersThisMonth - customersLastMonth) / customersLastMonth * 100).toFixed(1))
        : (customersThisMonth > 0 ? 100 : 0);
      
      // Fetch all mechanic heads and superadmins
      const mechanics = users.filter(u => u.role === 'mechanic' || u.role === 'superadmin');

      // Fetch shop reviews from the shopReviews collection
      const reviewsSnapshot = await getDocs(collection(db, 'shopReviews'));
      const reviewsList = reviewsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate?.() || new Date()
      })).sort((a, b) => b.createdAt - a.createdAt);
      setShopReviews(reviewsList);

      // Count total vehicles and service history from all customers
      let totalVehicles = 0;
      let totalServiceHistory = 0;
      let servicesThisMonth = 0;
      let servicesLastMonth = 0;
      
      const allCustomers = users.filter(u => u.role === 'user');
      const serviceDates = []; // Store all service dates for chart
      
      for (const u of allCustomers) {
        const carsSnapshot = await getDocs(collection(db, 'users', u.id, 'cars'));
        totalVehicles += carsSnapshot.size;
        
        // Count service history and track by date
        for (const carDoc of carsSnapshot.docs) {
          const serviceHistorySnapshot = await getDocs(collection(db, 'users', u.id, 'cars', carDoc.id, 'serviceHistory'));
          totalServiceHistory += serviceHistorySnapshot.size;
          
          // Count services in the last 30 days vs previous 30 days
          serviceHistorySnapshot.docs.forEach(serviceDoc => {
            const serviceData = serviceDoc.data();
            const serviceDate = serviceData.timestamp?.toDate?.() || serviceData.date?.toDate?.() || new Date(0);
            
            // Store service date for chart
            serviceDates.push(serviceDate);
            
            if (serviceDate >= thirtyDaysAgo) {
              servicesThisMonth++;
            } else if (serviceDate >= sixtyDaysAgo && serviceDate < thirtyDaysAgo) {
              servicesLastMonth++;
            }
          });
        }
      }
      
      setAllServiceDates(serviceDates);
      
      const servicesGrowth = servicesLastMonth > 0 
        ? parseFloat(((servicesThisMonth - servicesLastMonth) / servicesLastMonth * 100).toFixed(1))
        : (servicesThisMonth > 0 ? 100 : 0);

      // Fetch part requests
      const requestsSnapshot = await getDocs(collection(db, 'partRequests'));
      const requests = requestsSnapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate?.() || doc.data().timestamp?.toDate?.() || new Date(0)
      }));
      setAllRequests(requests); // Store for filter processing
      const pendingRequests = requests.filter(r => r.status === 'pending').length;
      const completedRequests = requests.filter(r => r.status === 'completed' || r.status === 'approved').length;

      // Fetch inventory parts
      const partsSnapshot = await getDocs(collection(db, 'inventory'));
      console.log('Parts snapshot size:', partsSnapshot.size);
      const parts = partsSnapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate?.() || new Date(0)
      }));
      console.log('Parts array:', parts);
      console.log('Parts length:', parts.length);
      const lowStockParts = parts.filter(p => (p.quantity || 0) <= (p.minStock || p.reorderLevel || 10));
      const outOfStockParts = parts.filter(p => (p.quantity || 0) === 0);
      
      // Calculate parts growth (new parts added in last 30 days vs previous 30 days)
      const partsThisMonth = parts.filter(p => p.createdAt >= thirtyDaysAgo).length;
      const partsLastMonth = parts.filter(p => p.createdAt >= sixtyDaysAgo && p.createdAt < thirtyDaysAgo).length;
      const partsGrowth = partsLastMonth > 0 
        ? parseFloat(((partsThisMonth - partsLastMonth) / partsLastMonth * 100).toFixed(1))
        : (partsThisMonth > 0 ? 100 : 0);

      // Calculate inventory value
      const totalInventoryValue = parts.reduce((sum, p) => sum + ((p.price || 0) * (p.quantity || 0)), 0);

      // Get top categories by count
      const categoryCount = {};
      parts.forEach(p => {
        const cat = p.category || 'Uncategorized';
        categoryCount[cat] = (categoryCount[cat] || 0) + 1;
      });
      const topCategories = Object.entries(categoryCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count }));

      // Low stock items for analytics
      const lowStockItemsData = lowStockParts
        .sort((a, b) => (a.quantity || 0) - (b.quantity || 0))
        .slice(0, 8)
        .map(p => ({
          id: p.id,
          name: p.name,
          category: p.category,
          quantity: p.quantity || 0,
          minStock: p.minStock || p.reorderLevel || 10,
          price: p.price || 0,
          status: (p.quantity || 0) === 0 ? 'Out of Stock' : 'Low Stock'
        }));

      setLowStockItems(lowStockItemsData);
      setInventoryStats({
        totalValue: totalInventoryValue,
        lowStockCount: lowStockParts.length,
        outOfStockCount: outOfStockParts.length,
        topCategories
      });

      // Recent part requests data
      const recentRequestsData = requests
        .sort((a, b) => {
          const aTime = a.createdAt?.toDate?.() || new Date(0);
          const bTime = b.createdAt?.toDate?.() || new Date(0);
          return bTime - aTime;
        })
        .slice(0, 3)
        .map((req, idx) => ({
          id: req.id,
          image: null,
          partName: req.parts?.[0]?.name || 'Multiple Parts',
          requestId: `REQ-${String(idx + 1).padStart(6, '0')}`,
          quantity: req.parts?.reduce((sum, p) => sum + (p.quantity || 0), 0) || 0,
          totalCost: `₱${(req.parts?.reduce((sum, p) => sum + (p.price || 0) * (p.quantity || 1), 0) || 0).toFixed(2)}`,
          requestTime: req.createdAt?.toDate?.() || new Date(),
          mechanic: req.mechanicName || req.requesterName || 'Unknown',
          status: req.status || 'pending'
        }));

      // Store mechanics for filter processing
      setAllMechanics(mechanics);
      
      console.log('Data stored - Requests:', requests.length, 'Service dates:', serviceDates.length, 'Mechanics:', mechanics.length);

      console.log('Setting stats with totalParts:', parts.length);
      setStats({
        totalServices: totalServiceHistory,
        servicesChange: servicesGrowth,
        totalParts: parts.length,
        partsChange: partsGrowth,
        totalCustomers: customers.length,
        customersChange: customerGrowth,
        totalVehicles,
        totalRequests: requests.length,
        pendingRequests,
        completedServices: completedRequests,
        lowStockParts: inventoryStats.lowStockCount
      });

      setRecentRequests(recentRequestsData);
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setLoading(false);
    }
  };

  // Process services chart data based on filter using actual service dates
  const processServicesChartData = () => {
    try {
      console.log('Processing services chart data...');
      console.log('allRequests:', allRequests.length);
      console.log('allServiceDates:', allServiceDates.length);
      console.log('servicesFilter:', servicesFilter);
      
      const now = new Date();
      const dailyData = {};
      
      // Determine date range based on filter
      const getDaysToShow = () => {
        if (servicesFilter === 'today') return 1;
        if (servicesFilter === 'week') return 7;
        return 30; // month
      };
      
      const daysToShow = getDaysToShow();
      
      // Initialize data structure
      for (let i = daysToShow - 1; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        date.setHours(0, 0, 0, 0);
        const dateKey = date.toISOString().split('T')[0];
        dailyData[dateKey] = { services: 0, parts: 0, date: dateKey };
      }
      
      // Count part requests per day
      allRequests.forEach(req => {
        const requestDate = req.createdAt;
        if (requestDate) {
          const dateKey = requestDate.toISOString().split('T')[0];
          if (dailyData[dateKey]) {
            dailyData[dateKey].parts++;
          }
        }
      });
      
      // Count actual services per day from service history
      allServiceDates.forEach(serviceDate => {
        if (serviceDate) {
          const dateKey = serviceDate.toISOString().split('T')[0];
          if (dailyData[dateKey]) {
            dailyData[dateKey].services++;
          }
        }
      });
      
      // Convert to array and format labels
      const chartData = Object.values(dailyData).map(item => {
        const date = new Date(item.date);
        let label;
        
        if (servicesFilter === 'today') {
          label = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        } else if (servicesFilter === 'week') {
          label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        } else {
          label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }
        
        return {
          day: label,
          services: item.services,
          parts: item.parts
        };
      });
      
      console.log('Processed chart data:', chartData);
      setServicesChartData(chartData);
    } catch (error) {
      console.error('Error processing services chart data:', error);
    }
  };

  // Process mechanic performance data based on filter
  const processMechanicChartData = () => {
    try {
      const now = new Date();
      let startDate;
      
      if (mechanicFilter === 'today') {
        startDate = new Date(now.setHours(0, 0, 0, 0));
      } else if (mechanicFilter === 'week') {
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      } else {
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      }
      
      const mechanicsPerformance = allMechanics.map(mech => {
        const mechanicId = mech.id;
        
        // Count completed requests for this mechanic head within time range
        const mechanicRequests = allRequests.filter(r => {
          const requestDate = r.createdAt;
          return r.mechanicId === mechanicId && 
                 (r.status === 'approved' || r.status === 'completed') &&
                 requestDate >= startDate;
        });
        
        // Count pending requests within time range
        const pendingRequests = allRequests.filter(r => {
          const requestDate = r.createdAt;
          return r.mechanicId === mechanicId && 
                 r.status === 'pending' &&
                 requestDate >= startDate;
        });
        
        return {
          id: mechanicId,
          name: mech.name || mech.displayName || mech.email?.split('@')[0] || 'Unknown',
          completedRequests: mechanicRequests.length,
          pendingRequests: pendingRequests.length
        };
      });
      
      const sortedMechanics = mechanicsPerformance
        .sort((a, b) => b.completedRequests - a.completedRequests)
        .slice(0, 6);
      
      setMechanicChartData(sortedMechanics);
      setTopMechanics(sortedMechanics);
    } catch (error) {
      console.error('Error processing mechanic chart data:', error);
    }
  };

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  // Process chart data when raw data or filters change
  useEffect(() => {
    processServicesChartData();
  }, [servicesFilter, allRequests, allServiceDates]);
  
  useEffect(() => {
    if (allMechanics.length > 0 && allRequests.length > 0) {
      processMechanicChartData();
    }
  }, [mechanicFilter, allMechanics, allRequests]);

  const formatTime = (date) => {
    if (!date) return 'N/A';
    const d = date instanceof Date ? date : new Date(date);
    return d.toLocaleString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const toggleMobileCard = (requestId) => {
    setExpandedMobileCards(prev =>
      prev.includes(requestId)
        ? prev.filter(id => id !== requestId)
        : [...prev, requestId]
    );
  };

  const StarRating = ({ rating, totalRatings }) => {
    const numericRating = typeof rating === 'number' ? rating : parseFloat(rating) || 0;
    const fullStars = Math.floor(numericRating);
    const hasHalfStar = numericRating % 1 >= 0.5;
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <div style={{ display: 'flex', gap: '2px' }}>
          {[...Array(fullStars)].map((_, i) => (
            <svg key={`full-${i}`} width="16" height="16" viewBox="0 0 24 24" fill="#ff9e0b" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
            </svg>
          ))}
          {hasHalfStar && (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="halfGrad">
                  <stop offset="50%" stopColor="#ff9e0b" />
                  <stop offset="50%" stopColor="#cbd5e0" />
                </linearGradient>
              </defs>
              <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="url(#halfGrad)" />
            </svg>
          )}
          {[...Array(emptyStars)].map((_, i) => (
            <svg key={`empty-${i}`} width="16" height="16" viewBox="0 0 24 24" fill="#cbd5e0" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
            </svg>
          ))}
        </div>
        <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#374151' }}>
          {numericRating.toFixed(1)}
        </span>
        <span style={{ fontSize: '0.75rem', color: '#9CA3AF' }}>
          ({totalRatings || 0})
        </span>
      </div>
    );
  };

  if (loading) {
    return <Loading text="Loading dashboard..." />;
  }

  return (
    <div className="dashboard-page">
      {user?.role === 'superadmin' ? <SuperAdminSidebar /> : <AdminSidebar />}
      
      <div className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`}>
        <NavigationBar
          title="Dashboard"
          onProfileClick={() => setProfileOpen(true)}
          userRole="admin"
          userName={user?.displayName || 'Admin'}
          userEmail={user?.email || ''}
        />

        <div className="dashboard-content">
          <div className="page-header">
            <div>
              <h1 className="page-title">MotoHub Admin Dashboard</h1>
              <div className="breadcrumb">
                <span>Dashboard</span>
                <span>/</span>
                <span>Overview</span>
              </div>
            </div>
          </div>

          <div className="stats-grid">
            {/* Total Services Card */}
            <div style={{
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              borderRadius: '20px',
              padding: '1.75rem',
              color: 'white',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: '0 10px 30px rgba(102, 126, 234, 0.3)',
              transition: 'transform 0.3s ease, box-shadow 0.3s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-5px)';
              e.currentTarget.style.boxShadow = '0 15px 40px rgba(102, 126, 234, 0.4)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 10px 30px rgba(102, 126, 234, 0.3)';
            }}>
              <div style={{ position: 'absolute', top: '10px', right: '10px', opacity: 0.2 }}>
                <Wrench size={80} />
              </div>
              <div style={{ position: 'relative', zIndex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                  <div style={{ 
                    background: 'rgba(255, 255, 255, 0.2)', 
                    padding: '0.75rem', 
                    borderRadius: '12px',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <Wrench size={24} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.875rem', opacity: 0.9 }}>Total Services</div>
                    <div style={{ 
                      fontSize: '0.75rem', 
                      background: stats.servicesChange >= 0 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      marginTop: '4px'
                    }}>
                      {stats.servicesChange >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                      {Math.abs(stats.servicesChange)}%
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: '2.5rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
                  {stats.totalServices.toLocaleString()}
                </div>
                <div style={{ fontSize: '0.875rem', opacity: 0.8, marginTop: '0.5rem' }}>
                  Completed this month
                </div>
              </div>
            </div>

            {/* Inventory Parts Card */}
            <div style={{
              background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
              borderRadius: '20px',
              padding: '1.75rem',
              color: 'white',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: '0 10px 30px rgba(240, 147, 251, 0.3)',
              transition: 'transform 0.3s ease, box-shadow 0.3s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-5px)';
              e.currentTarget.style.boxShadow = '0 15px 40px rgba(240, 147, 251, 0.4)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 10px 30px rgba(240, 147, 251, 0.3)';
            }}>
              <div style={{ position: 'absolute', top: '10px', right: '10px', opacity: 0.2 }}>
                <Package size={80} />
              </div>
              <div style={{ position: 'relative', zIndex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                  <div style={{ 
                    background: 'rgba(255, 255, 255, 0.2)', 
                    padding: '0.75rem', 
                    borderRadius: '12px',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <Package size={24} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.875rem', opacity: 0.9 }}>Inventory Parts</div>
                    <div style={{ 
                      fontSize: '0.75rem', 
                      background: stats.partsChange >= 0 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      marginTop: '4px'
                    }}>
                      {stats.partsChange >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                      {Math.abs(stats.partsChange)}%
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: '2.5rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
                  {stats.totalParts.toLocaleString()}
                </div>
                <div style={{ fontSize: '0.875rem', opacity: 0.8, marginTop: '0.5rem' }}>
                  Items in stock
                </div>
              </div>
            </div>

            {/* Total Customers Card */}
            <div style={{
              background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
              borderRadius: '20px',
              padding: '1.75rem',
              color: 'white',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: '0 10px 30px rgba(79, 172, 254, 0.3)',
              transition: 'transform 0.3s ease, box-shadow 0.3s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-5px)';
              e.currentTarget.style.boxShadow = '0 15px 40px rgba(79, 172, 254, 0.4)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 10px 30px rgba(79, 172, 254, 0.3)';
            }}>
              <div style={{ position: 'absolute', top: '10px', right: '10px', opacity: 0.2 }}>
                <Users size={80} />
              </div>
              <div style={{ position: 'relative', zIndex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                  <div style={{ 
                    background: 'rgba(255, 255, 255, 0.2)', 
                    padding: '0.75rem', 
                    borderRadius: '12px',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <Users size={24} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.875rem', opacity: 0.9 }}>Total Customers</div>
                    <div style={{ 
                      fontSize: '0.75rem', 
                      background: stats.customersChange >= 0 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      marginTop: '4px'
                    }}>
                      {stats.customersChange >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                      {Math.abs(stats.customersChange)}%
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: '2.5rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
                  {stats.totalCustomers.toLocaleString()}
                </div>
                <div style={{ fontSize: '0.875rem', opacity: 0.8, marginTop: '0.5rem' }}>
                  Active users
                </div>
              </div>
            </div>
          </div>

          <div className="charts-row">
            {/* Services Trend Chart */}
            <div className="chart-card" style={{ gridColumn: 'span 2' }}>
              <div className="card-header">
                <div>
                  <h2>Services & Parts Requests Trend</h2>
                  <p style={{ fontSize: '0.875rem', color: '#6B7280', marginTop: '0.25rem' }}>
                    {servicesFilter === 'today' ? 'Today' : servicesFilter === 'week' ? 'Last 7 days' : 'Last 30 days'}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => setServicesFilter('today')}
                    style={{
                      padding: '6px 12px',
                      background: servicesFilter === 'today' ? 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)' : '#f3f4f6',
                      color: servicesFilter === 'today' ? 'white' : '#6b7280',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    Today
                  </button>
                  <button
                    onClick={() => setServicesFilter('week')}
                    style={{
                      padding: '6px 12px',
                      background: servicesFilter === 'week' ? 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)' : '#f3f4f6',
                      color: servicesFilter === 'week' ? 'white' : '#6b7280',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    Week
                  </button>
                  <button
                    onClick={() => setServicesFilter('month')}
                    style={{
                      padding: '6px 12px',
                      background: servicesFilter === 'month' ? 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)' : '#f3f4f6',
                      color: servicesFilter === 'month' ? 'white' : '#6b7280',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    Month
                  </button>
                </div>
              </div>
              <div style={{ padding: '1.5rem', paddingTop: '0.5rem' }}>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={servicesChartData}>
                    <defs>
                      <linearGradient id="colorServices" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorParts" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="day" stroke="#6B7280" style={{ fontSize: '12px' }} />
                    <YAxis stroke="#6B7280" style={{ fontSize: '12px' }} />
                    <Tooltip 
                      contentStyle={{ 
                        background: 'white', 
                        border: '1px solid #E5E7EB',
                        borderRadius: '8px',
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                      }}
                    />
                    <Legend />
                    <Area 
                      type="monotone" 
                      dataKey="services" 
                      stroke="#3b82f6" 
                      fillOpacity={1} 
                      fill="url(#colorServices)"
                      name="Services Completed"
                    />
                    <Area 
                      type="monotone" 
                      dataKey="parts" 
                      stroke="#f59e0b" 
                      fillOpacity={1} 
                      fill="url(#colorParts)"
                      name="Parts Requests"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Inventory Status Pie Chart */}
            <div className="chart-card">
              <div className="card-header">
                <div>
                  <h2>Inventory Status</h2>
                  <p style={{ fontSize: '0.875rem', color: '#6B7280', marginTop: '0.25rem' }}>
                    Stock level distribution
                  </p>
                </div>
              </div>
              <div style={{ padding: '1.5rem', paddingTop: '0.5rem' }}>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'In Stock', value: stats.totalParts - inventoryStats.lowStockCount - inventoryStats.outOfStockCount, color: '#10b981' },
                        { name: 'Low Stock', value: inventoryStats.lowStockCount, color: '#f59e0b' },
                        { name: 'Out of Stock', value: inventoryStats.outOfStockCount, color: '#ef4444' }
                      ]}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {[
                        { name: 'In Stock', value: stats.totalParts - inventoryStats.lowStockCount - inventoryStats.outOfStockCount, color: '#10b981' },
                        { name: 'Low Stock', value: inventoryStats.lowStockCount, color: '#f59e0b' },
                        { name: 'Out of Stock', value: inventoryStats.outOfStockCount, color: '#ef4444' }
                      ].map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ 
                        background: 'white', 
                        border: '1px solid #E5E7EB',
                        borderRadius: '8px',
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Mechanic Performance Chart */}
            <div className="chart-card">
              <div className="card-header">
                <div>
                  <h2>Mechanic & Superadmin Performance</h2>
                  <p style={{ fontSize: '0.875rem', color: '#6B7280', marginTop: '0.25rem' }}>
                    Top 5 by completed requests
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => setMechanicFilter('today')}
                    style={{
                      padding: '6px 12px',
                      background: mechanicFilter === 'today' ? 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)' : '#f3f4f6',
                      color: mechanicFilter === 'today' ? 'white' : '#6b7280',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    Today
                  </button>
                  <button
                    onClick={() => setMechanicFilter('week')}
                    style={{
                      padding: '6px 12px',
                      background: mechanicFilter === 'week' ? 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)' : '#f3f4f6',
                      color: mechanicFilter === 'week' ? 'white' : '#6b7280',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    Week
                  </button>
                  <button
                    onClick={() => setMechanicFilter('month')}
                    style={{
                      padding: '6px 12px',
                      background: mechanicFilter === 'month' ? 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)' : '#f3f4f6',
                      color: mechanicFilter === 'month' ? 'white' : '#6b7280',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    Month
                  </button>
                </div>
              </div>
              <div style={{ padding: '1.5rem', paddingTop: '0.5rem' }}>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={mechanicChartData.slice(0, 5)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="name" stroke="#6B7280" style={{ fontSize: '12px' }} />
                    <YAxis stroke="#6B7280" style={{ fontSize: '12px' }} />
                    <Tooltip 
                      contentStyle={{ 
                        background: 'white', 
                        border: '1px solid #E5E7EB',
                        borderRadius: '8px',
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                      }}
                    />
                    <Legend />
                    <Bar dataKey="completedRequests" fill="#10b981" radius={[8, 8, 0, 0]} name="Completed" />
                    <Bar dataKey="pendingRequests" fill="#f59e0b" radius={[8, 8, 0, 0]} name="Pending" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="charts-row">
            {/* Top Categories Bar Chart */}
            <div className="chart-card">
              <div className="card-header">
                <div>
                  <h2>Top Part Categories</h2>
                  <p style={{ fontSize: '0.875rem', color: '#6B7280', marginTop: '0.25rem' }}>
                    Most common inventory categories
                  </p>
                </div>
              </div>
              <div style={{ padding: '1.5rem', paddingTop: '0.5rem' }}>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart 
                    data={inventoryStats.topCategories.map(cat => ({
                      name: cat.name,
                      count: cat.count
                    }))}
                    layout="vertical"
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis type="number" stroke="#6B7280" style={{ fontSize: '12px' }} />
                    <YAxis dataKey="name" type="category" stroke="#6B7280" style={{ fontSize: '12px' }} width={100} />
                    <Tooltip 
                      contentStyle={{ 
                        background: 'white', 
                        border: '1px solid #E5E7EB',
                        borderRadius: '8px',
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                      }}
                    />
                    <Bar dataKey="count" fill="#3b82f6" radius={[0, 8, 8, 0]} name="Parts Count" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Shop Reviews */}
            <div className="chart-card">
              <div className="card-header">
                <div>
                  <h2>Recent Shop Reviews</h2>
                  {shopReviews.length > 0 && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <StarRating 
                        rating={shopReviews.reduce((sum, r) => sum + (r.rating || 0), 0) / shopReviews.length} 
                        totalRatings={shopReviews.length}
                      />
                    </div>
                  )}
                </div>
              </div>
              <div style={{ maxHeight: '400px', overflowY: 'auto', padding: '0.5rem 1.5rem 1.5rem' }}>
                {shopReviews.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {shopReviews.slice(0, 5).map((review, index) => (
                      <div 
                        key={review.id || index}
                        style={{
                          padding: '16px',
                          background: '#F9FAFB',
                          borderRadius: '8px',
                          border: '1px solid #E5E7EB'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '8px' }}>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.875rem', color: '#111827' }}>
                              {review.customerName || 'Anonymous'}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#6B7280', marginTop: '2px' }}>
                              {review.createdAt?.toLocaleDateString?.() || 'N/A'}
                            </div>
                          </div>
                          <StarRating rating={review.rating || 0} totalRatings={0} />
                        </div>
                        {review.comment && (
                          <p style={{ fontSize: '0.875rem', color: '#374151', margin: 0, lineHeight: '1.5' }}>
                            {review.comment}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '3rem', color: '#9CA3AF' }}>
                    No reviews yet
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bottom-row">
            {/* Low Stock Alerts */}
            <div className="chart-card" style={{ gridColumn: 'span 2' }}>
              <div className="card-header">
                <div>
                  <h2>Low Stock Alerts</h2>
                  <p style={{ fontSize: '0.875rem', color: '#6B7280', marginTop: '0.25rem' }}>
                    Items requiring immediate attention
                  </p>
                </div>
                <button className="view-details" onClick={() => navigate('/admindashboard/inventory')}>
                  View All
                </button>
              </div>
              <div style={{ padding: '1.5rem' }}>
                {lowStockItems.length > 0 ? (
                  <div style={{ display: 'grid', gap: '0.75rem' }}>
                    {lowStockItems.slice(0, 5).map((item) => (
                      <div 
                        key={item.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '1rem',
                          background: item.status === 'Out of Stock' ? '#FEE2E2' : '#FEF3C7',
                          borderRadius: '8px',
                          borderLeft: `4px solid ${item.status === 'Out of Stock' ? '#DC2626' : '#F59E0B'}`
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, color: '#111827', marginBottom: '0.25rem' }}>
                            {item.name}
                          </div>
                          <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>
                            {item.category} • Min Stock: {item.minStock}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', marginRight: '1rem' }}>
                          <div style={{
                            fontSize: '1.25rem',
                            fontWeight: 700,
                            color: item.status === 'Out of Stock' ? '#DC2626' : '#F59E0B'
                          }}>
                            {item.quantity}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#6B7280' }}>units left</div>
                        </div>
                        <div style={{
                          padding: '0.5rem 1rem',
                          background: item.status === 'Out of Stock' ? '#DC2626' : '#F59E0B',
                          color: 'white',
                          borderRadius: '6px',
                          fontSize: '0.875rem',
                          fontWeight: 600,
                          whiteSpace: 'nowrap'
                        }}>
                          {item.status === 'Out of Stock' ? <AlertTriangle size={14} style={{ display: 'inline', marginRight: '4px' }} /> : null}
                          {item.status}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{
                    padding: '2rem',
                    textAlign: 'center',
                    color: '#10b981',
                    background: '#D1FAE5',
                    borderRadius: '8px'
                  }}>
                    <CheckCircle size={48} style={{ margin: '0 auto 1rem' }} />
                    <div style={{ fontWeight: 600 }}>All inventory levels are healthy!</div>
                  </div>
                )}
              </div>
            </div>

            {/* Shop Reviews */}
            <div className="chart-card">
              <div className="card-header">
                <div>
                  <h2>Recent Shop Reviews</h2>
                  {shopReviews.length > 0 && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <StarRating 
                        rating={shopReviews.reduce((sum, r) => sum + (r.rating || 0), 0) / shopReviews.length} 
                        totalRatings={shopReviews.length}
                      />
                    </div>
                  )}
                </div>
              </div>
              <div style={{ maxHeight: '400px', overflowY: 'auto', padding: '0.5rem 1.5rem 1.5rem' }}>
                {shopReviews.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {shopReviews.slice(0, 5).map((review, index) => (
                      <div 
                        key={review.id || index}
                        style={{
                          padding: '16px',
                          background: '#F9FAFB',
                          borderRadius: '8px',
                          border: '1px solid #E5E7EB'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '8px' }}>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.875rem', color: '#111827' }}>
                              {review.customerName || 'Anonymous'}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#6B7280', marginTop: '2px' }}>
                              {review.createdAt?.toLocaleDateString?.() || 'N/A'}
                            </div>
                          </div>
                          <StarRating rating={review.rating || 0} totalRatings={0} />
                        </div>
                        {review.comment && (
                          <p style={{ fontSize: '0.875rem', color: '#374151', margin: 0, lineHeight: '1.5' }}>
                            {review.comment}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '3rem', color: '#9CA3AF' }}>
                    No reviews yet
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bottom-row" style={{ marginTop: '2rem' }}>
            <div className="chart-card orders-card" style={{ gridColumn: 'span 2' }}>
              <div className="card-header">
                <h2>Recent Part Requests</h2>
                <button className="view-details" onClick={() => navigate('/admindashboard/adminrequest')}>View All</button>
              </div>
              <div className="orders-table">
                {/* Card List */}
                <div className="orders-mobile-list" style={{ display: 'block' }}>
                  {recentRequests.length > 0 ? (
                    recentRequests.map(request => (
                      <div 
                        key={request.id} 
                        className="orders-mobile-card"
                        onClick={() => setSelectedRequest(request)}
                        style={{ cursor: 'pointer' }}
                      >
                        <div className="orders-mobile-card-header">
                          <div className="orders-mobile-info">
                            <div className="orders-mobile-part">
                              {request.partName}
                            </div>
                            <div className="orders-mobile-mechanic">
                              Mechanic: {request.mechanic}
                            </div>
                          </div>
                        </div>

                        <div className="orders-mobile-meta">
                          <span className="orders-mobile-badge quantity">
                            <Package size={14} />
                            {request.quantity} items
                          </span>
                          <span className={`orders-mobile-badge status-${request.status}`}>
                            {request.status}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ 
                      padding: '2rem', 
                      textAlign: 'center', 
                      color: '#6B7280',
                      fontSize: '0.875rem'
                    }}>
                      <Wrench size={48} style={{ margin: '0 auto 1rem', opacity: 0.5 }} />
                      <p>No recent part requests</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="chart-card">
              <div className="card-header">
                <h2>Quick Stats</h2>
              </div>
              <div style={{ padding: '1.5rem' }}>
                <div style={{ display: 'grid', gap: '1rem' }}>
                  <div style={{ 
                    padding: '1rem', 
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    borderRadius: '12px',
                    color: 'white'
                  }}>
                    <div style={{ fontSize: '0.875rem', opacity: 0.9, marginBottom: '0.5rem' }}>Total Vehicles</div>
                    <div style={{ fontSize: '2rem', fontWeight: 700 }}>{stats.totalVehicles}</div>
                  </div>
                  
                  <div style={{ 
                    padding: '1rem', 
                    background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                    borderRadius: '12px',
                    color: 'white'
                  }}>
                    <div style={{ fontSize: '0.875rem', opacity: 0.9, marginBottom: '0.5rem' }}>Pending Requests</div>
                    <div style={{ fontSize: '2rem', fontWeight: 700 }}>{stats.pendingRequests}</div>
                  </div>
                  
                  <div style={{ 
                    padding: '1rem', 
                    background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
                    borderRadius: '12px',
                    color: 'white'
                  }}>
                    <div style={{ fontSize: '0.875rem', opacity: 0.9, marginBottom: '0.5rem' }}>Completed Services</div>
                    <div style={{ fontSize: '2rem', fontWeight: 700 }}>{stats.completedServices}</div>
                  </div>

                  <div style={{ 
                    padding: '1rem', 
                    background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
                    borderRadius: '12px',
                    color: 'white'
                  }}>
                    <div style={{ fontSize: '0.875rem', opacity: 0.9, marginBottom: '0.5rem' }}>Total Requests</div>
                    <div style={{ fontSize: '2rem', fontWeight: 700 }}>{stats.totalRequests}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} user={user} />
      
      {/* Request Details Modal */}
      {selectedRequest && (
        <div 
          className="modal-overlay" 
          onClick={() => setSelectedRequest(null)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }}
        >
          <div 
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'white',
              borderRadius: '16px',
              padding: '2rem',
              maxWidth: '500px',
              width: '90%',
              maxHeight: '80vh',
              overflow: 'auto',
              position: 'relative',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
            }}
          >
            <button
              onClick={() => setSelectedRequest(null)}
              style={{
                position: 'absolute',
                top: '1rem',
                right: '1rem',
                background: '#F3F4F6',
                border: 'none',
                borderRadius: '8px',
                padding: '0.5rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background 0.2s'
              }}
              onMouseEnter={(e) => e.target.style.background = '#E5E7EB'}
              onMouseLeave={(e) => e.target.style.background = '#F3F4F6'}
            >
              <X size={20} />
            </button>

            <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '1.5rem', color: '#111827' }}>
              Request Details
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ 
                padding: '1rem', 
                background: '#F9FAFB', 
                borderRadius: '8px',
                borderLeft: '4px solid #3b82f6'
              }}>
                <div style={{ fontSize: '0.75rem', color: '#6B7280', marginBottom: '0.25rem' }}>
                  Part Name
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 600, color: '#111827' }}>
                  {selectedRequest.partName}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div style={{ padding: '1rem', background: '#F9FAFB', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#6B7280', marginBottom: '0.25rem' }}>
                    Request ID
                  </div>
                  <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>
                    {selectedRequest.requestId}
                  </div>
                </div>

                <div style={{ padding: '1rem', background: '#F9FAFB', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#6B7280', marginBottom: '0.25rem' }}>
                    Quantity
                  </div>
                  <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>
                    {selectedRequest.quantity} items
                  </div>
                </div>
              </div>

              <div style={{ padding: '1rem', background: '#F9FAFB', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.75rem', color: '#6B7280', marginBottom: '0.25rem' }}>
                  Total Cost
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#3b82f6' }}>
                  {selectedRequest.totalCost}
                </div>
              </div>

              <div style={{ padding: '1rem', background: '#F9FAFB', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.75rem', color: '#6B7280', marginBottom: '0.25rem' }}>
                  Mechanic
                </div>
                <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>
                  {selectedRequest.mechanic}
                </div>
              </div>

              <div style={{ padding: '1rem', background: '#F9FAFB', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.75rem', color: '#6B7280', marginBottom: '0.25rem' }}>
                  Request Time
                </div>
                <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>
                  <Clock size={14} style={{ display: 'inline', marginRight: '0.5rem' }} />
                  {formatTime(selectedRequest.requestTime)}
                </div>
              </div>

              <div style={{ padding: '1rem', background: '#F9FAFB', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.75rem', color: '#6B7280', marginBottom: '0.5rem' }}>
                  Status
                </div>
                <span className={`status-badge ${selectedRequest.status}`} style={{ fontSize: '0.875rem' }}>
                  {selectedRequest.status}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
