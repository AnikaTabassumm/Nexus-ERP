"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Partner = { id: number; username: string };
type Product = {
  id: number;
  sku: string;
  name: string;
  unit_price: string;
};
type Order = {
  id: number;
  reference: string;
  partner: number;
  partner_name: string;
  status: string;
  notes: string;
  total: string;
  created_at: string;
  lines: {
    product: number;
    product_name: string;
    quantity: string;
    unit_price: string;
  }[];
};

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [partner, setPartner] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([{ product: "", quantity: "1" }]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadData() {
    const [o, p, pr] = await Promise.all([
      api<any>("/orders/"),
      api<Partner[]>("/orders/partners/"),
      api<Product[]>("/products/")
    ]);

    setOrders(o.results || o);
    setPartners(p);
    setProducts(Array.isArray(pr) ? pr : (pr as any).results || []);
  }

  useEffect(() => {
    loadData().catch(e => setError(e.message));
  }, []);

  function updateItem(index: number, field: "product" | "quantity", value: string) {
    setItems(current =>
      current.map((item, i) => i === index ? { ...item, [field]: value } : item)
    );
  }

  function addItem() {
    setItems(current => [...current, { product: "", quantity: "1" }]);
  }

  function removeItem(index: number) {
    setItems(current => current.filter((_, i) => i !== index));
  }

  async function createOrder(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!partner || items.some(x => !x.product || Number(x.quantity) <= 0)) {
      setError("Select a partner, products and valid quantities.");
      return;
    }

    setBusy(true);
    try {
      await api("/orders/", {
        method: "POST",
        body: JSON.stringify({
          partner: Number(partner),
          notes,
          items: items.map(x => ({
            product: Number(x.product),
            quantity: x.quantity
          }))
        })
      });

      setMessage("Order created successfully.");
      setPartner("");
      setNotes("");
      setItems([{ product: "", quantity: "1" }]);
      await loadData();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id: number, status: string) {
    setError("");
    setMessage("");
    try {
      await api(`/orders/${id}/change_status/`, {
        method: "POST",
        body: JSON.stringify({ status })
      });
      setMessage("Order status updated.");
      await loadData();
    } catch (e: any) {
      setError(e.message);
    }
  }

  function nextStatus(status: string) {
    const transitions: Record<string, string> = {
      draft: "submitted",
      submitted: "approved",
      approved: "processing",
      processing: "shipped",
      shipped: "completed"
    };
    return transitions[status];
  }

  return (
    <main className="main">
      <a href="/dashboard">← Dashboard</a>
      <h1 style={{ marginTop: 20 }}>Orders</h1>
      <p className="muted">Order creation and internal order management</p>

      {error && <p className="error">{error}</p>}
      {message && <p style={{ color: "green" }}>{message}</p>}

      <section className="card" style={{ marginTop: 24 }}>
        <h2>Create Order</h2>

        <form onSubmit={createOrder}>
          <label>Partner</label>
          <select
            className="input"
            value={partner}
            onChange={e => setPartner(e.target.value)}
            required
          >
            <option value="">Select partner</option>
            {partners.map(p => (
              <option key={p.id} value={p.id}>{p.username}</option>
            ))}
          </select>

          <h3 style={{ marginTop: 20 }}>Order Items</h3>

          {items.map((item, index) => (
            <div key={index} style={{
              display: "flex",
              gap: 10,
              marginBottom: 12,
              alignItems: "center"
            }}>
              <select
                className="input"
                value={item.product}
                onChange={e => updateItem(index, "product", e.target.value)}
                required
              >
                <option value="">Select product</option>
                {products.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku}) — ৳{p.unit_price}
                  </option>
                ))}
              </select>

              <input
                className="input"
                type="number"
                min="0.01"
                step="0.01"
                value={item.quantity}
                onChange={e => updateItem(index, "quantity", e.target.value)}
                required
              />

              {items.length > 1 && (
                <button type="button" onClick={() => removeItem(index)}>
                  Remove
                </button>
              )}
            </div>
          ))}

          <button type="button" onClick={addItem}>
            + Add Item
          </button>

          <div style={{ marginTop: 16 }}>
            <label>Notes</label>
            <textarea
              className="input"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Order notes..."
            />
          </div>

          <button type="submit" disabled={busy} style={{ marginTop: 16 }}>
            {busy ? "Creating..." : "Create Order"}
          </button>
        </form>
      </section>

      <section className="card" style={{ marginTop: 24 }}>
        <h2>Order History</h2>

        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Partner</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Created</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map(order => (
                <tr key={order.id}>
                  <td>{order.reference}</td>
                  <td>{order.partner_name}</td>
                  <td>
                    {order.lines?.map((line, i) => (
                      <div key={i}>
                        {line.product_name} × {line.quantity}
                      </div>
                    ))}
                  </td>
                  <td>৳{order.total}</td>
                  <td>{order.status}</td>
                  <td>{new Date(order.created_at).toLocaleDateString()}</td>
                  <td>
                    {nextStatus(order.status) && (
                      <button
                        type="button"
                        onClick={() => changeStatus(order.id, nextStatus(order.status))}
                      >
                        {nextStatus(order.status)}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!orders.length && <p className="muted">No orders found.</p>}
      </section>
    </main>
  );
}