import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../Context/AuthContext'
import { API_URL } from '../Authentication/Authentication'
import UserAvatar from '../Common/UserAvatar'
import {
  ArrowLeftIcon as ArrowBackIcon,
  ClockIcon as AccessTimeIcon,
  TruckIcon as LocalShippingOutlinedIcon,
  CircleCheckIcon as CheckCircleOutlineIcon,
  StoreIcon as StorefrontOutlinedIcon,
  TriangleAlertIcon as ReportProblemOutlinedIcon,
  CircleXIcon as CancelOutlinedIcon,
  StarSolidIcon as StarIcon,
  StarIcon as StarBorderIcon,
} from "../Common/icons"

const STATUS_STEPS = ['paid', 'delivered', 'completed']

const STATUS_CONFIG = {
  paid:      { label: 'Order Placed',  icon: <AccessTimeIcon />,           color: 'var(--star)' },
  delivered: { label: 'Delivered',     icon: <LocalShippingOutlinedIcon />, color: 'var(--repost)' },
  completed: { label: 'Completed',     icon: <CheckCircleOutlineIcon />,    color: 'var(--accent)' },
  disputed:  { label: 'Problem reported', icon: <ReportProblemOutlinedIcon />, color: 'var(--danger)' },
  cancelled: { label: 'Cancelled',     icon: <CancelOutlinedIcon />,        color: 'var(--text-secondary)' },
}

// matches the server: before this the buyer has to ask the seller to cancel
const BUYER_CANCEL_AFTER_MS = 3 * 24 * 60 * 60 * 1000

const formatDay = (date) =>
  new Date(date).toLocaleDateString('en-NG', { day: 'numeric', month: 'long' })

// ── Order Actions ─────────────────────────────────────────────────────────────
function OrderActions({ order, user, onChanged }) {
  const [busy,      setBusy]      = useState(false)
  const [error,     setError]     = useState('')
  const [reporting, setReporting] = useState(false)
  const [reason,    setReason]    = useState('')

  const isBuyer  = user?.id === order.buyer_id
  const isSeller = user?.id === order.seller_id
  const { status } = order
  const disputed = status === 'disputed'
  // orders from before escrow paid the seller straight away, so nothing is held
  const held     = order.escrow_status === 'held'

  const act = async (action, { confirm, body } = {}) => {
    if (confirm && !window.confirm(confirm)) return
    setBusy(true); setError('')
    try {
      await axios.put(`${API_URL}/orders/${order.id}/${action}`, body)
      setReporting(false)
      await onChanged()
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  const canConfirm = isBuyer && (status === 'delivered' || disputed)
  const canReport  = isBuyer && held
  const canCancel  = (isSeller && (held || disputed)) ||
    (isBuyer && held && status === 'paid' && Date.now() - new Date(order.created_at) > BUYER_CANCEL_AFTER_MS)

  return (
    <>
      {held && (
        <p className="orderNotice">
          {status === 'paid'
            ? 'The payment is on hold until the order is delivered.'
            : `The payment goes to the seller when the buyer confirms, or on ${formatDay(order.review_deadline_at)} if no problem is reported.`}
          {isBuyer && status === 'paid' && !canCancel &&
            ' If it has not arrived within 3 days of ordering you can cancel here. Before that, ask the seller to cancel.'}
        </p>
      )}
      {disputed && (
        <p className="orderNotice">
          Problem reported: “{order.dispute_reason}”. The payment is frozen until the buyer confirms,
          the seller refunds, or Cruizen decides.
        </p>
      )}

      {isSeller && status === 'paid' && (
        <button className="markDeliveredBtn" disabled={busy} onClick={() => act('deliver')}>
          <LocalShippingOutlinedIcon sx={{ fontSize: 18 }} /> Mark as Delivered
        </button>
      )}
      {canConfirm && (
        <button className="markDeliveredBtn" disabled={busy}
          onClick={() => act('complete', { confirm: 'Confirm you received this order? The seller will be paid and this cannot be undone.' })}>
          <CheckCircleOutlineIcon sx={{ fontSize: 18 }} /> I received my order
        </button>
      )}
      {canReport && !reporting && (
        <button className="orderSecondaryBtn" disabled={busy} onClick={() => setReporting(true)}>
          Report a problem
        </button>
      )}
      {canReport && reporting && (
        <div className="reviewSection">
          <h4 className="reviewSectionTitle">What went wrong?</h4>
          <textarea className="reviewTextarea" rows={3} maxLength={1000} value={reason}
            placeholder="e.g. It never arrived, or it is not what was advertised"
            onChange={(e) => setReason(e.target.value)} />
          <button className="submitReviewBtn" disabled={busy || !reason.trim()}
            onClick={() => act('dispute', { body: { reason } })}>
            Hold the payment and report
          </button>
        </div>
      )}
      {canCancel && (
        <button className="orderSecondaryBtn" disabled={busy}
          onClick={() => act('cancel', { confirm: 'Cancel this order and refund the buyer in full?' })}>
          {isSeller ? 'Cancel and refund the buyer' : 'Cancel and get a refund'}
        </button>
      )}
      {disputed && user?.is_admin && !isBuyer && !isSeller && (
        <>
          <button className="markDeliveredBtn" disabled={busy}
            onClick={() => act('resolve', { body: { outcome: 'refund' }, confirm: 'Refund the buyer?' })}>
            Decide: refund the buyer
          </button>
          <button className="orderSecondaryBtn" disabled={busy}
            onClick={() => act('resolve', { body: { outcome: 'release' }, confirm: 'Pay the seller?' })}>
            Decide: pay the seller
          </button>
        </>
      )}

      {error && <p style={{ color: 'var(--danger)', textAlign: 'center', fontSize: '13px' }}>{error}</p>}
    </>
  )
}

// ── Star Picker ───────────────────────────────────────────────────────────────
function StarPicker({ value, onChange }) {
  const [hovered, setHovered] = useState(0)
  return (
    <div style={{ display: 'flex', gap: '4px' }}>
      {[1, 2, 3, 4, 5].map((s) => (
        <button
          key={s}
          onClick={() => onChange(s)}
          onMouseEnter={() => setHovered(s)}
          onMouseLeave={() => setHovered(0)}
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px' }}
        >
          {s <= (hovered || value)
            ? <StarIcon sx={{ fontSize: 32, color: 'var(--star)' }} />
            : <StarBorderIcon sx={{ fontSize: 32, color: 'var(--star)' }} />
          }
        </button>
      ))}
    </div>
  )
}

// ── Review Section ────────────────────────────────────────────────────────────
function ReviewSection({ order, user, onReviewed }) {
  const [canReview,      setCanReview]      = useState(false)
  const [alreadyReviewed, setAlreadyReviewed] = useState(false)
  const [reviewStatus,   setReviewStatus]   = useState(null)
  const [rating,         setRating]         = useState(0)
  const [reviewText,     setReviewText]     = useState('')
  const [submitting,     setSubmitting]     = useState(false)
  const [success,        setSuccess]        = useState(false)
  const [error,          setError]          = useState('')
  const [checkLoading,   setCheckLoading]   = useState(true)

  const isBuyer  = user?.id === order.buyer_id
  const isSeller = user?.id === order.seller_id

  useEffect(() => {
    const checkReview = async () => {
      try {
        const res = await axios.get(
          `${API_URL}/reviews/can-review/${order.id}`,
        )
        setCanReview(res.data.can_review)
        setAlreadyReviewed(res.data.already_reviewed)
        setReviewStatus(res.data)
      } catch (err) {
        console.error(err)
      } finally {
        setCheckLoading(false)
      }
    }
    if (order.status === 'delivered' || order.status === 'completed') {
      checkReview()
    } else {
      setCheckLoading(false)
    }
  }, [order.id, order.status])

  const handleSubmit = async () => {
    if (!rating) { setError('Please select a rating'); return }
    setSubmitting(true); setError('')
    try {
      await axios.post(`${API_URL}/reviews/create`, {
        order_id: order.id,
        rating,
        review_text: reviewText || null
      })
      setSuccess(true)
      onReviewed()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit review')
    } finally {
      setSubmitting(false)
    }
  }

  if (checkLoading) return null

  // not delivered yet, disputed or cancelled
  if (order.status !== 'delivered' && order.status !== 'completed') return null

  // already reviewed
  if (alreadyReviewed) return (
    <div className="reviewSection">
      <div className="reviewDone">
        <CheckCircleOutlineIcon sx={{ fontSize: 20, color: 'var(--repost)' }} />
        <p>You have already reviewed this order.</p>
      </div>
    </div>
  )

  // review submitted just now
  if (success) return (
    <div className="reviewSection">
      <div className="reviewDone">
        <CheckCircleOutlineIcon sx={{ fontSize: 20, color: 'var(--repost)' }} />
        <p>Review submitted! Thank you.</p>
      </div>
    </div>
  )

  // window not open yet
  if (reviewStatus && !canReview && !alreadyReviewed && reviewStatus.review_eligible_at) {
    const eligibleAt = new Date(reviewStatus.review_eligible_at)
    const now = new Date()
    if (eligibleAt > now) return (
      <div className="reviewSection">
        <div className="reviewNotice">
          <AccessTimeIcon sx={{ fontSize: 16, color: 'var(--star)' }} />
          <div>
            <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '13px' }}>
              Review unlocks in {Math.ceil((eligibleAt - now) / (1000 * 60 * 60))} hours
            </p>
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
              Expires {new Date(reviewStatus.review_deadline_at).toLocaleDateString('en-NG', {
                day: 'numeric', month: 'short'
              })}
            </p>
          </div>
        </div>
      </div>
    )
  }

  // window expired
  if (reviewStatus && !canReview && !alreadyReviewed) return (
    <div className="reviewSection">
      <div className="reviewNotice" style={{ borderColor: 'var(--danger)' }}>
        <p style={{ color: 'var(--danger)', fontSize: '13px', fontWeight: 600 }}>
          Review window has expired.
        </p>
      </div>
    </div>
  )

  // can review
  if (!canReview) return null

  const reviewTarget = isBuyer
    ? `@${order.seller_username}`
    : `@${order.buyer_username}`

  return (
    <div className="reviewSection">
      <h4 className="reviewSectionTitle">
        Leave a Review for {reviewTarget}
      </h4>

      {/* Star Rating */}
      <div className="reviewStarRow">
        <StarPicker value={rating} onChange={setRating} />
        {rating > 0 && (
          <span style={{ fontSize: '13px', color: 'var(--text-secondary)', marginLeft: '8px' }}>
            {['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'][rating]}
          </span>
        )}
      </div>

      {/* Review Text */}
      <textarea
        className="reviewTextarea"
        placeholder={`Share your experience with ${reviewTarget}... (optional)`}
        value={reviewText}
        onChange={(e) => setReviewText(e.target.value)}
        rows={3}
        maxLength={500}
      />
      <p style={{ fontSize: '11px', color: 'var(--text-secondary)', textAlign: 'right' }}>
        {reviewText.length}/500
      </p>

      {error && <p style={{ color: 'var(--danger)', fontSize: '13px' }}>{error}</p>}

      <button
        className="submitReviewBtn"
        onClick={handleSubmit}
        disabled={submitting || !rating}
      >
        {submitting ? 'Submitting...' : 'Submit Review'}
      </button>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function OrderDetailPage() {
  const { id }          = useParams()
  const navigate        = useNavigate()
  const { user } = useAuth()

  const [order,   setOrder]   = useState(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState('')

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const res = await axios.get(`${API_URL}/orders/${id}`)
        setOrder(res.data)
      } catch (err) {
        setError('Order not found.')
      } finally {
        setLoading(false)
      }
    }
    fetchOrder()
  }, [id])

  // refresh the order after an action or review
  const reloadOrder = async () => {
    try {
      const res = await axios.get(`${API_URL}/orders/${id}`)
      setOrder(res.data)
    } catch (err) { console.error(err) }
  }

  if (loading) return (
    <div className="orderDetailPage">
      <p style={{ textAlign: 'center', color: 'var(--accent)', padding: '3rem' }}>Loading order...</p>
    </div>
  )

  if (error || !order) return (
    <div className="orderDetailPage">
      <p style={{ textAlign: 'center', color: 'var(--danger)', padding: '3rem' }}>{error || 'Order not found'}</p>
    </div>
  )

  // a cancelled or disputed order stays at the step it had reached
  const currentStep = STATUS_STEPS.includes(order.status)
    ? STATUS_STEPS.indexOf(order.status)
    : order.delivered_at ? 1 : 0

  return (
    <div className="orderDetailPage">

      {/* Header */}
      <div className="orderDetailHeader">
        <button className="backBtn" aria-label="Go back" onClick={() => navigate(-1)}>
          <ArrowBackIcon sx={{ fontSize: 20 }} />
        </button>
        <h2>Order Details</h2>
      </div>

      {/* Status Timeline */}
      <div className="orderTimeline">
        {STATUS_STEPS.map((step, i) => {
          const done = i <= currentStep
          const cfg  = STATUS_CONFIG[step]
          return (
            <React.Fragment key={step}>
              <div className="timelineStep">
                <div className="timelineIcon" style={{
                  background: done ? cfg.color : 'var(--accent-mid)',
                  color: done ? 'var(--bg)' : 'var(--text-secondary)'
                }}>
                  {cfg.icon}
                </div>
                <p className="timelineLabel" style={{ color: done ? cfg.color : 'var(--text-secondary)' }}>
                  {cfg.label}
                </p>
              </div>
              {i < STATUS_STEPS.length - 1 && (
                <div className="timelineLine" style={{
                  background: i < currentStep ? 'var(--repost)' : 'var(--accent-mid)'
                }} />
              )}
            </React.Fragment>
          )
        })}
      </div>

      {/* Product Info */}
      <div className="orderDetailCard">
        <div className="orderDetailProduct">
          <div className="orderDetailImage">
            {order.image_url
              ? <img src={order.image_url} alt={order.product_name} />
              : <div className="orderImagePlaceholder" />
            }
          </div>
          <div className="orderDetailProductInfo">
            <p className="orderDetailProductName">{order.product_name}</p>
            <p className="orderDetailCategory">{order.category}</p>
            <p className="orderDetailPrice">₦{Number(order.price).toLocaleString()} × {order.quantity}</p>
            <p className="orderDetailTotal">Total: ₦{Number(order.amount).toLocaleString()}</p>
          </div>
        </div>
      </div>

      {/* Buyer / Seller Card */}
      <div className="orderDetailCard">
        <div className="orderPartyRow">
          <div className="orderParty">
            <p className="orderPartyLabel">Buyer</p>
            <div className="orderPartyUser">
              <UserAvatar avatar_url={order.buyer_avatar} name={order.buyer_name} size={36} />
              <div>
                <p className="orderPartyName">{order.buyer_name}</p>
                <p className="orderPartyUsername">@{order.buyer_username}</p>
              </div>
            </div>
          </div>
          <StorefrontOutlinedIcon sx={{ color: 'var(--accent-mid)', fontSize: 28 }} />
          <div className="orderParty">
            <p className="orderPartyLabel">Seller</p>
            <div className="orderPartyUser">
              <UserAvatar avatar_url={order.seller_avatar} name={order.seller_name} size={36} />
              <div>
                <p className="orderPartyName">{order.seller_name}</p>
                <p className="orderPartyUsername">@{order.seller_username}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Order Meta */}
      <div className="orderDetailCard orderMeta">
        <div className="orderMetaRow">
          <span>Order ID</span>
          <span className="orderMetaVal">{order.id.slice(0, 8).toUpperCase()}</span>
        </div>
        <div className="orderMetaRow">
          <span>Date</span>
          <span className="orderMetaVal">{new Date(order.created_at).toLocaleDateString('en-NG', {
            day: 'numeric', month: 'long', year: 'numeric'
          })}</span>
        </div>
        <div className="orderMetaRow">
          <span>Status</span>
          <span className="orderMetaVal" style={{ color: STATUS_CONFIG[order.status]?.color, fontWeight: 700 }}>
            {STATUS_CONFIG[order.status]?.label}
          </span>
        </div>
        {order.delivered_at && (
          <div className="orderMetaRow">
            <span>Delivered</span>
            <span className="orderMetaVal">{new Date(order.delivered_at).toLocaleDateString('en-NG', {
              day: 'numeric', month: 'long', year: 'numeric'
            })}</span>
          </div>
        )}
      </div>

      <OrderActions order={order} user={user} onChanged={reloadOrder} />

      {/* Review Section */}
      <ReviewSection
        order={order}
        user={user}
        onReviewed={reloadOrder}
      />

    </div>
  )
}