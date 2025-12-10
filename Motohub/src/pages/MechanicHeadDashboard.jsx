import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSidebar } from '../context/SidebarContext.jsx';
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
  Clock,
  Users,
  Wrench,
  Calendar,
  CheckCircle,
  Activity,
  Filter
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { getUserRole } from '../utils/auth.js';
import MechanicSidebar from '../components/MechanicSidebar.jsx';
import SuperAdminSidebar from '../components/SuperAdminSidebar.jsx';
import ProfileModal from '../components/modals/ProfileModal.jsx';
import NavigationBar from "../components/NavigationBar.jsx";
import '../css/MechanicHeadDashboard.css';

const COLORS = ['#FBBF24', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444'];

export default function MechanicHeadDashboard() {
  const { user } = useAuth();
  const { sidebarOpen } = useSidebar();
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dailyWorkFilter, setDailyWorkFilter] = useState('week'); // 'day', 'week', 'month'
  const [completionTrendFilter, setCompletionTrendFilter] = useState('week'); // 'day', 'week', 'month'
  const [partsFilter, setPartsFilter] = useState('month'); // 'week', 'month', 'all'
  const [analytics, setAnalytics] = useState({
    dailyWork: [],
    mostUsedParts: [],
    taskCompletion: {
      avgTime: 0,
      completedToday: 0,
      completedThisWeek: 0,
      completedThisMonth: 0,
      totalPending: 0
    },
    totalCustomers: 0,
    totalReports: 0,
    completionTrend: []
  });
  const db = getFirestore();

  useEffect(() => {
    checkUserAccess();
  }, [user]);

  useEffect(() => {
    if (!loading && user) {
      fetchAnalytics();
    }
  }, [dailyWorkFilter, completionTrendFilter, partsFilter]);

  const checkUserAccess = async () => {
    if (!user) {
      navigate("/login");
      return;
    }

    try {
      const userRole = await getUserRole(user.uid);
      if (userRole !== 'mechanic' && userRole !== 'admin' && userRole !== 'superadmin') {
        navigate("/login");
        return;
      }
      
      await fetchAnalytics();
      setLoading(false);
    } catch (error) {
      console.error('Error checking user role:', error);
      setError('Access verification failed');
      setLoading(false);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const weekAgo = new Date(today);
      weekAgo.setDate(weekAgo.getDate() - 7);
      
      const monthAgo = new Date(today);
      monthAgo.setDate(monthAgo.getDate() - 30);

      // Fetch service reports (daily work)
      const reportsRef = collection(db, 'serviceReports');
      const mechanicReportsQuery = query(
        reportsRef,
        where('mechanicId', '==', user.uid)
      );
      
      const reportsSnapshot = await getDocs(mechanicReportsQuery);
      let reports = reportsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      // Sort by timestamp manually (descending)
      reports = reports.sort((a, b) => {
        const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return timeB - timeA;
      }).slice(0, 100);

      // Calculate daily work for the selected time period
      const dailyWorkMap = {};
      const dailyWorkLabels = [];
      
      if (dailyWorkFilter === 'day') {
        // Show hourly data for today
        for (let i = 23; i >= 0; i--) {
          const hour = 23 - i;
          const label = `${hour.toString().padStart(2, '0')}:00`;
          dailyWorkMap[label] = { date: label, count: 0, completed: 0, pending: 0 };
          dailyWorkLabels.push(label);
        }
        
        reports.forEach(report => {
          const reportDate = new Date(report.timestamp);
          if (reportDate >= today) {
            const hour = reportDate.getHours();
            const label = `${hour.toString().padStart(2, '0')}:00`;
            if (dailyWorkMap[label]) {
              dailyWorkMap[label].count++;
              if (report.status === 'completed' || report.status === 'done') {
                dailyWorkMap[label].completed++;
              } else {
                dailyWorkMap[label].pending++;
              }
            }
          }
        });
      } else {
        // Show daily data for week or month
        const daysToShow = dailyWorkFilter === 'month' ? 30 : 7;
        for (let i = daysToShow - 1; i >= 0; i--) {
          const date = new Date(today);
          date.setDate(date.getDate() - i);
          const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          dailyWorkMap[dateStr] = { date: dateStr, count: 0, completed: 0, pending: 0 };
          dailyWorkLabels.push(dateStr);
        }

        reports.forEach(report => {
          const date = new Date(report.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          if (dailyWorkMap[date]) {
            dailyWorkMap[date].count++;
            if (report.status === 'completed' || report.status === 'done') {
              dailyWorkMap[date].completed++;
            } else {
              dailyWorkMap[date].pending++;
            }
          }
        });
      }

      const dailyWork = dailyWorkLabels.map(label => dailyWorkMap[label]);

      // Calculate most used parts from part requests
      const partsRequestsRef = collection(db, 'partRequests');
      const partsQuery = query(
        partsRequestsRef,
        where('mechanicId', '==', user.uid)
      );
      
      const partsSnapshot = await getDocs(partsQuery);
      let partRequests = partsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      // Filter parts based on selected time period
      const partsFilterDate = new Date(today);
      if (partsFilter === 'week') {
        partsFilterDate.setDate(partsFilterDate.getDate() - 7);
      } else if (partsFilter === 'month') {
        partsFilterDate.setDate(partsFilterDate.getDate() - 30);
      }
      
      // Sort by createdAt manually and limit to 100
      partRequests = partRequests
        .filter(req => {
          if (partsFilter === 'all') return true;
          const reqDate = new Date(req.createdAt);
          return reqDate >= partsFilterDate;
        })
        .sort((a, b) => {
          const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return timeB - timeA;
        })
        .slice(0, 100);
      
      const partsMap = {};
      
      partRequests.forEach(doc => {
        const data = doc;
        if (data.parts && Array.isArray(data.parts)) {
          data.parts.forEach(part => {
            if (!partsMap[part.name]) {
              partsMap[part.name] = {
                name: part.name,
                count: 0,
                totalQuantity: 0
              };
            }
            partsMap[part.name].count++;
            partsMap[part.name].totalQuantity += part.quantity || 1;
          });
        }
      });

      const mostUsedParts = Object.values(partsMap)
        .sort((a, b) => b.totalQuantity - a.totalQuantity)
        .slice(0, 10)
        .map(part => ({
          name: part.name.length > 20 ? part.name.substring(0, 20) + '...' : part.name,
          quantity: part.totalQuantity,
          requests: part.count
        }));

      // Calculate task completion metrics
      const completedReports = reports.filter(r => r.status === 'completed' || r.status === 'done');
      const pendingReports = reports.filter(r => r.status === 'pending' || r.status === 'in-progress');
      
      const todayReports = completedReports.filter(r => 
        new Date(r.timestamp) >= today
      );
      const weekReports = completedReports.filter(r => 
        new Date(r.timestamp) >= weekAgo
      );
      const monthReports = completedReports.filter(r => 
        new Date(r.timestamp) >= monthAgo
      );

      // Calculate average completion time (if we have timestamp and completedAt)
      let avgTime = 0;
      const reportsWithCompletionTime = completedReports.filter(r => r.completedAt && r.timestamp);
      if (reportsWithCompletionTime.length > 0) {
        const totalTime = reportsWithCompletionTime.reduce((sum, r) => {
          const start = new Date(r.timestamp);
          const end = new Date(r.completedAt);
          return sum + (end - start);
        }, 0);
        avgTime = totalTime / reportsWithCompletionTime.length;
      }

      // Calculate completion trend for the selected period
      const completionTrendMap = {};
      const completionTrendLabels = [];
      
      if (completionTrendFilter === 'day') {
        // Show hourly data for today
        for (let i = 23; i >= 0; i--) {
          const hour = 23 - i;
          const label = `${hour.toString().padStart(2, '0')}:00`;
          completionTrendMap[label] = { date: label, count: 0, completed: 0, pending: 0 };
          completionTrendLabels.push(label);
        }
        
        reports.forEach(report => {
          const reportDate = new Date(report.timestamp);
          if (reportDate >= today) {
            const hour = reportDate.getHours();
            const label = `${hour.toString().padStart(2, '0')}:00`;
            if (completionTrendMap[label]) {
              completionTrendMap[label].count++;
              if (report.status === 'completed' || report.status === 'done') {
                completionTrendMap[label].completed++;
              } else {
                completionTrendMap[label].pending++;
              }
            }
          }
        });
      } else {
        // Show daily data for week or month
        const daysToShow = completionTrendFilter === 'month' ? 30 : 7;
        for (let i = daysToShow - 1; i >= 0; i--) {
          const date = new Date(today);
          date.setDate(date.getDate() - i);
          const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          completionTrendMap[dateStr] = { date: dateStr, count: 0, completed: 0, pending: 0 };
          completionTrendLabels.push(dateStr);
        }

        reports.forEach(report => {
          const date = new Date(report.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          if (completionTrendMap[date]) {
            completionTrendMap[date].count++;
            if (report.status === 'completed' || report.status === 'done') {
              completionTrendMap[date].completed++;
            } else {
              completionTrendMap[date].pending++;
            }
          }
        });
      }
      
      const completionTrend = completionTrendLabels.map(label => {
        const dateData = completionTrendMap[label];
        return {
          date: label,
          completed: dateData.completed,
          pending: dateData.pending,
          total: dateData.count
        };
      });

      // Fetch total customers served
      const customersRef = collection(db, 'users');
      const customersQuery = query(
        customersRef,
        where('role', '==', 'user')
      );
      const customersSnapshot = await getDocs(customersQuery);

      setAnalytics({
        dailyWork,
        mostUsedParts,
        taskCompletion: {
          avgTime: Math.round(avgTime / (1000 * 60 * 60)), // Convert to hours
          completedToday: todayReports.length,
          completedThisWeek: weekReports.length,
          completedThisMonth: monthReports.length,
          totalPending: pendingReports.length
        },
        totalCustomers: customersSnapshot.size,
        totalReports: reports.length,
        completionTrend
      });

    } catch (error) {
      console.error('Error fetching analytics:', error);
      setError('Failed to load analytics');
    }
  };

  if (loading) {
    return <Loading text="Loading analytics" />;
  }

  if (error) {
    return <div className="error">{error}</div>;
  }

  return (
    <div className={`dashboard-container mechanic-page${!sidebarOpen ? ' sidebar-collapsed' : ''}`}> 
      {user?.role === 'superadmin' ? (
        <SuperAdminSidebar />
      ) : (
        <MechanicSidebar active={location.pathname === '/mechanicheaddashboard'} />
      )}
      <div className={`main-content${!sidebarOpen ? ' expanded' : ''}`}> 
        <NavigationBar
          title="Analytics Dashboard"
          userRole="mechanic"
          userName={user?.displayName || 'Mechanic Head'}
          userEmail={user?.email || ''}
          onProfileClick={() => setProfileOpen(true)}
        />
        <div className="content-area">
          {/* Summary Cards */}
          <div className="dashboard-summary-cards">
            <div className="summary-card">
              <div className="summary-card-icon" style={{ background: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)' }}>
                <Users size={24} color="#fff" />
              </div>
              <div className="summary-card-content">
                <p className="summary-card-label">Total Customers</p>
                <h3 className="summary-card-value">{analytics.totalCustomers}</h3>
              </div>
            </div>

            <div className="summary-card">
              <div className="summary-card-icon" style={{ background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)' }}>
                <CheckCircle size={24} color="#fff" />
              </div>
              <div className="summary-card-content">
                <p className="summary-card-label">Completed This Week</p>
                <h3 className="summary-card-value">{analytics.taskCompletion.completedThisWeek}</h3>
              </div>
            </div>

            <div className="summary-card">
              <div className="summary-card-icon" style={{ background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)' }}>
                <Clock size={24} color="#fff" />
              </div>
              <div className="summary-card-content">
                <p className="summary-card-label">Avg Completion Time</p>
                <h3 className="summary-card-value">{analytics.taskCompletion.avgTime}h</h3>
              </div>
            </div>

            <div className="summary-card">
              <div className="summary-card-icon" style={{ background: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)' }}>
                <Activity size={24} color="#fff" />
              </div>
              <div className="summary-card-content">
                <p className="summary-card-label">Pending Tasks</p>
                <h3 className="summary-card-value">{analytics.taskCompletion.totalPending}</h3>
              </div>
            </div>
          </div>

          {/* Analytics Charts Grid */}
          <div className="analytics-charts-grid">
            {/* Daily Work Done - Bar Chart */}
            <div className="chart-card">
              <div className="chart-header">
                <div className="chart-title-group">
                  <Calendar size={20} color="#FBBF24" />
                  <h3>Daily Work Done</h3>
                </div>
                <div className="chart-header-controls">
                  <div className="mini-filter-buttons">
                    <button 
                      className={`mini-filter-btn ${dailyWorkFilter === 'day' ? 'active' : ''}`}
                      onClick={() => setDailyWorkFilter('day')}
                    >
                      Today
                    </button>
                    <button 
                      className={`mini-filter-btn ${dailyWorkFilter === 'week' ? 'active' : ''}`}
                      onClick={() => setDailyWorkFilter('week')}
                    >
                      Week
                    </button>
                    <button 
                      className={`mini-filter-btn ${dailyWorkFilter === 'month' ? 'active' : ''}`}
                      onClick={() => setDailyWorkFilter('month')}
                    >
                      Month
                    </button>
                  </div>
                </div>
              </div>
              <div className="chart-content">
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.dailyWork}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="date" stroke="#6B7280" style={{ fontSize: '12px' }} />
                    <YAxis stroke="#6B7280" style={{ fontSize: '12px' }} />
                    <Tooltip 
                      contentStyle={{ 
                        background: '#fff', 
                        border: '1px solid #E5E7EB',
                        borderRadius: '8px',
                        boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                      }}
                    />
                    <Legend />
                    <Bar dataKey="completed" fill="#10B981" name="Completed" radius={[8, 8, 0, 0]} />
                    <Bar dataKey="pending" fill="#FBBF24" name="Pending" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Task Completion Speed - Line Chart */}
            <div className="chart-card">
              <div className="chart-header">
                <div className="chart-title-group">
                  <TrendingUp size={20} color="#FBBF24" />
                  <h3>Task Completion Trend</h3>
                </div>
                <div className="chart-header-controls">
                  <div className="mini-filter-buttons">
                    <button 
                      className={`mini-filter-btn ${completionTrendFilter === 'day' ? 'active' : ''}`}
                      onClick={() => setCompletionTrendFilter('day')}
                    >
                      Today
                    </button>
                    <button 
                      className={`mini-filter-btn ${completionTrendFilter === 'week' ? 'active' : ''}`}
                      onClick={() => setCompletionTrendFilter('week')}
                    >
                      Week
                    </button>
                    <button 
                      className={`mini-filter-btn ${completionTrendFilter === 'month' ? 'active' : ''}`}
                      onClick={() => setCompletionTrendFilter('month')}
                    >
                      Month
                    </button>
                  </div>
                </div>
              </div>
              <div className="chart-content">
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={analytics.completionTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="date" stroke="#6B7280" style={{ fontSize: '12px' }} />
                    <YAxis stroke="#6B7280" style={{ fontSize: '12px' }} />
                    <Tooltip 
                      contentStyle={{ 
                        background: '#fff', 
                        border: '1px solid #E5E7EB',
                        borderRadius: '8px',
                        boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                      }}
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="completed" 
                      stroke="#10B981" 
                      strokeWidth={3}
                      name="Completed Tasks"
                      dot={{ fill: '#10B981', r: 5 }}
                      activeDot={{ r: 7 }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="total" 
                      stroke="#3B82F6" 
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      name="Total Tasks"
                      dot={{ fill: '#3B82F6', r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Most Used Parts - Horizontal Bar Chart */}
            <div className="chart-card full-width">
              <div className="chart-header">
                <div className="chart-title-group">
                  <Package size={20} color="#FBBF24" />
                  <h3>Most Used Parts</h3>
                </div>
                <div className="chart-header-controls">
                  <div className="mini-filter-buttons">
                    <button 
                      className={`mini-filter-btn ${partsFilter === 'week' ? 'active' : ''}`}
                      onClick={() => setPartsFilter('week')}
                    >
                      Week
                    </button>
                    <button 
                      className={`mini-filter-btn ${partsFilter === 'month' ? 'active' : ''}`}
                      onClick={() => setPartsFilter('month')}
                    >
                      Month
                    </button>
                    <button 
                      className={`mini-filter-btn ${partsFilter === 'all' ? 'active' : ''}`}
                      onClick={() => setPartsFilter('all')}
                    >
                      All Time
                    </button>
                  </div>
                </div>
              </div>
              <div className="chart-content">
                {analytics.mostUsedParts.length > 0 ? (
                  <ResponsiveContainer width="100%" height={400}>
                    <BarChart 
                      data={analytics.mostUsedParts} 
                      layout="vertical"
                      margin={{ top: 5, right: 30, left: 100, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                      <XAxis type="number" stroke="#6B7280" style={{ fontSize: '12px' }} />
                      <YAxis 
                        type="category" 
                        dataKey="name" 
                        stroke="#6B7280" 
                        style={{ fontSize: '12px' }}
                        width={90}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          background: '#fff', 
                          border: '1px solid #E5E7EB',
                          borderRadius: '8px',
                          boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                        }}
                      />
                      <Legend />
                      <Bar 
                        dataKey="quantity" 
                        fill="#FBBF24" 
                        name="Total Quantity Used"
                        radius={[0, 8, 8, 0]}
                      >
                        {analytics.mostUsedParts.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="no-data-message">
                    <Package size={48} color="#D1D5DB" />
                    <p>No parts data available</p>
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
