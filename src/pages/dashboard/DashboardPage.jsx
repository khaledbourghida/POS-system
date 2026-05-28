import React, { useEffect, useState } from 'react';
import { execute, queryOne } from '../../db/database';
import { formatCurrency } from '../../utils/formatters';
import { TrendingUp, Package, AlertTriangle, ArrowUpRight, Calendar, DollarSign } from 'lucide-react';

const DashboardPage = () => {
  const [stats, setStats] = useState({
    todayRevenue: 0,
    todayProfit: 0,
    weeklyRevenue: 0,
    totalRevenue: 0,
    lowStockCount: 0,
    totalProducts: 0
  });

  const [topProducts, setTopProducts] = useState([]);
  const [recentSales, setRecentSales] = useState([]);

  useEffect(() => {
    // 1. Calculate Today's Revenue and Profit
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString();

    const salesToday = execute(`
      SELECT total, subtotal, discount 
      FROM sales 
      WHERE createdAt >= $today AND status = 'completed'
    `, { $today: todayStr });

    const rev = salesToday.reduce((sum, s) => sum + s.total, 0);
    
    const profitData = execute(`
      SELECT SUM((si.unitPrice - p.costPrice) * si.quantity - si.discount) as profit
      FROM sale_items si
      JOIN sales s ON s.id = si.saleId
      JOIN products p ON p.id = si.productId
      WHERE s.createdAt >= $today AND s.status = 'completed'
    `, { $today: todayStr });

    const prof = profitData.length > 0 && profitData[0].profit ? profitData[0].profit : 0;

    // 1.1 Weekly Revenue (Completed sales in the last 7 days)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 6);
    weekAgo.setHours(0, 0, 0, 0);
    const weekAgoStr = weekAgo.toISOString();

    const salesWeekly = execute(`
      SELECT SUM(total) as total
      FROM sales
      WHERE createdAt >= $weekAgo AND status = 'completed'
    `, { $weekAgo: weekAgoStr });
    const weeklyRev = salesWeekly.length > 0 && salesWeekly[0].total ? salesWeekly[0].total : 0;

    // 1.2 Total Revenue (All completed sales)
    const salesTotal = execute(`
      SELECT SUM(total) as total
      FROM sales
      WHERE status = 'completed'
    `);
    const totalRev = salesTotal.length > 0 && salesTotal[0].total ? salesTotal[0].total : 0;

    // 2. Low Stock Alerts
    const lowStock = queryOne(`SELECT COUNT(*) as count FROM products WHERE stock <= minStock AND isActive = 1`);
    
    // 3. Total Products
    const totProd = queryOne(`SELECT COUNT(*) as count FROM products WHERE isActive = 1`);

    setStats({
      todayRevenue: rev,
      todayProfit: prof,
      weeklyRevenue: weeklyRev,
      totalRevenue: totalRev,
      lowStockCount: lowStock ? lowStock.count : 0,
      totalProducts: totProd ? totProd.count : 0
    });

    // 4. Top 5 Products Today
    const top = execute(`
      SELECT p.name, SUM(si.quantity) as qtySold, SUM(si.total) as revenue
      FROM sale_items si
      JOIN sales s ON s.id = si.saleId
      JOIN products p ON p.id = si.productId
      WHERE s.createdAt >= $today AND s.status = 'completed'
      GROUP BY p.id
      ORDER BY qtySold DESC
      LIMIT 5
    `, { $today: todayStr });
    setTopProducts(top);

    // 5. Recent Sales
    const recent = execute(`
      SELECT s.id, s.receiptNumber, s.total, s.createdAt, s.paymentMethod
      FROM sales s
      WHERE s.status = 'completed'
      ORDER BY s.createdAt DESC
      LIMIT 5
    `);
    setRecentSales(recent);

  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold mb-6">Dashboard</h1>
      
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6">
        <div className="bg-surface p-6 rounded-xl border border-border">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-muted text-sm font-medium mb-1">Today's Revenue</p>
              <h3 className="text-2xl font-bold text-primary-accent">{formatCurrency(stats.todayRevenue, true)}</h3>
            </div>
            <div className="p-2.5 bg-primary-accent/10 rounded-lg text-primary-accent">
              <TrendingUp size={20} />
            </div>
          </div>
        </div>

        <div className="bg-surface p-6 rounded-xl border border-border">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-muted text-sm font-medium mb-1">Today's Profit</p>
              <h3 className="text-2xl font-bold text-accent-success">{formatCurrency(stats.todayProfit, true)}</h3>
            </div>
            <div className="p-2.5 bg-accent-success/10 rounded-lg text-accent-success">
              <ArrowUpRight size={20} />
            </div>
          </div>
        </div>

        <div className="bg-surface p-6 rounded-xl border border-border">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-muted text-sm font-medium mb-1">Weekly Revenue</p>
              <h3 className="text-2xl font-bold text-primary-accent">{formatCurrency(stats.weeklyRevenue, true)}</h3>
            </div>
            <div className="p-2.5 bg-primary-accent/10 rounded-lg text-primary-accent">
              <Calendar size={20} />
            </div>
          </div>
        </div>

        <div className="bg-surface p-6 rounded-xl border border-border">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-muted text-sm font-medium mb-1">Total Revenue</p>
              <h3 className="text-2xl font-bold text-accent-success">{formatCurrency(stats.totalRevenue, true)}</h3>
            </div>
            <div className="p-2.5 bg-accent-success/10 rounded-lg text-accent-success">
              <DollarSign size={20} />
            </div>
          </div>
        </div>

        <div className="bg-surface p-6 rounded-xl border border-border">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-muted text-sm font-medium mb-1">Active Products</p>
              <h3 className="text-2xl font-bold">{stats.totalProducts}</h3>
            </div>
            <div className="p-2.5 bg-surface-alt rounded-lg text-secondary">
              <Package size={20} />
            </div>
          </div>
        </div>

        <div className="bg-surface p-6 rounded-xl border border-border">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-muted text-sm font-medium mb-1">Low Stock Alerts</p>
              <h3 className={`text-2xl font-bold ${stats.lowStockCount > 0 ? 'text-accent-danger' : ''}`}>
                {stats.lowStockCount}
              </h3>
            </div>
            <div className={`p-2.5 rounded-lg ${stats.lowStockCount > 0 ? 'bg-accent-danger/10 text-accent-danger' : 'bg-surface-alt text-muted'}`}>
              <AlertTriangle size={20} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products */}
        <div className="bg-surface p-6 rounded-xl border border-border">
          <h2 className="text-xl font-bold mb-4">Top Selling Products Today</h2>
          {topProducts.length === 0 ? (
            <p className="text-muted text-sm">No sales data yet today.</p>
          ) : (
            <div className="space-y-4">
              {topProducts.map((p, i) => (
                <div key={i} className="flex justify-between items-center pb-3 border-b border-border last:border-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-surface-alt flex items-center justify-center font-bold text-sm">
                      {i + 1}
                    </div>
                    <span className="font-medium">{p.name}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">{formatCurrency(p.revenue, true)}</div>
                    <div className="text-xs text-muted">{p.qtySold} sold</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Sales */}
        <div className="bg-surface p-6 rounded-xl border border-border">
          <h2 className="text-xl font-bold mb-4">Recent Sales</h2>
          {recentSales.length === 0 ? (
            <p className="text-muted text-sm">No recent sales.</p>
          ) : (
            <div className="space-y-4">
              {recentSales.map(s => (
                <div key={s.id} className="flex justify-between items-center pb-3 border-b border-border last:border-0 last:pb-0">
                  <div>
                    <div className="font-medium">#{s.receiptNumber}</div>
                    <div className="text-xs text-muted">{new Date(s.createdAt).toLocaleTimeString()}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-primary-accent">{formatCurrency(s.total, true)}</div>
                    <div className="text-xs text-muted uppercase">{s.paymentMethod}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

    </div>
  );
};

export default DashboardPage;
