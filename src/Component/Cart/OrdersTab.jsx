import React, { useState, useEffect } from 'react'
import axios from 'axios'
import "./Cart.css"
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../Context/AuthContext'
import { API_URL } from '../Authentication/Authentication'
import UserAvatar from '../Common/UserAvatar'
import {
  ShoppingBagIcon as ShoppingBagOutlinedIcon,
  StoreIcon as StorefrontOutlinedIcon,
  ClockIcon as AccessTimeIcon,
  CircleCheckIcon as CheckCircleOutlineIcon,
  TruckIcon as LocalShippingOutlinedIcon,
  TriangleAlertIcon as ReportProblemOutlinedIcon,
  CircleXIcon as CancelOutlinedIcon,
} from "../Common/icons"

const STATUS_CONFIG = {
  paid:      { label: 'Awaiting Delivery', color: 'var(--star)', icon: <AccessTimeIcon sx={{ fontSize: 14 }} /> },
  delivered: { label: 'Delivered',         color: 'var(--repost)', icon: <LocalShippingOutlinedIcon sx={{ fontSize: 14 }} /> },
  completed: { label: 'Completed',         color: 'var(--accent)', icon: <CheckCircleOutlineIcon sx={{ fontSize: 14 }} /> },
  disputed:  { label: 'Problem reported',  color: 'var(--danger)', icon: <ReportProblemOutlinedIcon sx={{ fontSize: 14 }} /> },
  cancelled: { label: 'Cancelled',         color: 'var(--text-secondary)', icon: <CancelOutlinedIcon sx={{ fontSize: 14 }} /> },
}

function OrderCard({ order, type }) {
  const navigate = useNavigate()
  const status   = STATUS_CONFIG[order.status] || STATUS_CONFIG.paid
  const isSale   = type === 'sales'

  return (
    <div className="orderCard" onClick={() => navigate(`/order/${order.id}`)}>
      <div className="orderCardLeft">
        <div className="orderProductImage">
          {order.image_url
            ? <img src={order.image_url} alt={order.product_name} />
            : <div className="orderImagePlaceholder" />
          }
        </div>
        <div className="orderCardInfo">
          <p className="orderProductName">{order.product_name}</p>
          <p className="orderMeta">
            {isSale ? `Buyer: @${order.buyer_username}` : `Seller: @${order.seller_username}`}
          </p>
          <p className="orderMeta">Qty: {order.quantity} · ₦{Number(order.amount).toLocaleString()}</p>
          <p className="orderDate">{new Date(order.created_at).toLocaleDateString('en-NG', {
            day: 'numeric', month: 'short', year: 'numeric'
          })}</p>
        </div>
      </div>
      <div className="orderCardRight">
        <span className="orderStatusBadge" style={{ background: `color-mix(in srgb, ${status.color} 14%, transparent)`, color: status.color }}>
          {status.icon} {status.label}
        </span>
      </div>
    </div>
  )
}

export default function OrdersTab() {
  const {  user } = useAuth()
  const [view,    setView]    = useState('purchases')
  const [orders,  setOrders]  = useState([])
  const [loading, setLoading] = useState(true)

  const isVendor = user?.role === 'vendor' || user?.role === 'both'

  useEffect(() => {
    const fetchOrders = async () => {
      setLoading(true)
      try {
        const path = { purchases: 'my/purchases', sales: 'my/sales', disputes: 'disputes' }[view]
        const res = await axios.get(`${API_URL}/orders/${path}`)
        setOrders(res.data)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    fetchOrders()
  }, [view])

  return (
    <div className="ordersTab">
      {/* Toggle */}
      <div className="ordersToggle">
        <button
          className={`ordersToggleBtn ${view === 'purchases' ? 'active' : ''}`}
          onClick={() => setView('purchases')}
        >
          <ShoppingBagOutlinedIcon sx={{ fontSize: 16 }} /> My Purchases
        </button>
        {isVendor && (
          <button
            className={`ordersToggleBtn ${view === 'sales' ? 'active' : ''}`}
            onClick={() => setView('sales')}
          >
            <StorefrontOutlinedIcon sx={{ fontSize: 16 }} /> My Sales
          </button>
        )}
        {user?.is_admin && (
          <button
            className={`ordersToggleBtn ${view === 'disputes' ? 'active' : ''}`}
            onClick={() => setView('disputes')}
          >
            <ReportProblemOutlinedIcon sx={{ fontSize: 16 }} /> Disputes
          </button>
        )}
      </div>

      {/* List: skeleton while loading */}
      {loading ? (
        // reuse the skeleton from Cart but skip the toggle row (already rendered above)
        <div className="ordersList">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="orderCard" style={{ cursor: "default", pointerEvents: "none" }}>
              <div className="orderCardLeft">
                <div className="skelLine shimmer"
                  style={{ width: 60, height: 60, borderRadius: 8, flexShrink: 0 }} />
                <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
                  <div className="skelLine shimmer" style={{ width: "70%", height: 13 }} />
                  <div className="skelLine shimmer" style={{ width: "50%", height: 11 }} />
                  <div className="skelLine shimmer" style={{ width: "60%", height: 11 }} />
                  <div className="skelLine shimmer" style={{ width: "35%", height: 10 }} />
                </div>
              </div>
              <div className="skelLine shimmer"
                style={{ width: 90, height: 26, borderRadius: 20, flexShrink: 0 }} />
            </div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="ordersEmptyState">
          <ShoppingBagOutlinedIcon sx={{ fontSize: 48, color: 'var(--accent-mid)' }} />
          <p>{view === 'purchases' ? "You haven't bought anything yet." : view === 'sales' ? "No sales yet." : "No open disputes."}</p>
        </div>
      ) : (
        <div className="ordersList">
          {orders.map(order => (
            <OrderCard key={order.id} order={order} type={view} />
          ))}
        </div>
      )}
    </div>
  )
}
