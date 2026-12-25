
"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Product = {
  id: number;
  sku: string;
  name: string;
  unit_price: string;
};

type Order = {
  id: number;
  reference: string;
  status: string;
  notes: string;
  total: string;
  created_at: string;
  lines: {
    product_name: string;
    quantity: string;
    unit_price: string;
  }[];
};

export default function PartnerDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [items, setItems] = useState([{ product: "", quantity: "1" }]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function loadData() {
    const [orderResponse, productResponse] = await Promise.all([
      api<any>("/partner/orders/"),
      api<any>("/products/")
    ]);

    setOrders(orderResponse.results || orderResponse);
    setProducts(
      Array.isArray(productResponse)
        ? productResponse
        : productResponse.results || []
    );
  }

  useEffect(() => {
    loadData()
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  function updateItem(
    index: number,
    field: "product" | "quantity",
    value: string
  ) {
    setItems(current =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  }

  function addItem() {
    setItems(current => [
      ...current,
      { product: "", quantity: "1" }
    ]);
  }

  function removeItem(index: number) {
    setItems(current => current.filter((_, i) => i !== index));
  }

  async function createOrder(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (
      items.some(
        item =>
          !item.product ||
          !Number.isFinite(Number(item.quantity)) ||
          Number(item.quantity) <= 0
      )
    ) {
      setError("Select products and enter valid quantities.");
      return;
    }

    setBusy(true);

    try {
      await api("/orders/", {
        method: "POST",
        body: JSON.stringify({
          notes,
          items: items.map(item => ({
            product: Number(item.product),
            quantity: item.quantity
          }))
        })
      });

      setMessage("Your order was submitted successfully.");
      setItems([{ product: "", quantity: "1" }]);
      setNotes("");

      await loadData();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const activeOrders = orders.filter(
    order =>
      !["completed", "cancelled"].includes(order.status)
  );

  return (
    <main className="main">
      <a href="/dashboard">← Dashboard</a>

      <h1 style={{ marginTop: 20 }}>Partner Portal</h1>
      <p className="muted">
        Your orders and delivery progress
      </p>

      {error && <p className="error">{error}</p>}
      {message && <p style={{ color: "green" }}>{message}</p>}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 16,
          marginTop: 24
        }}
      >
        <div className="card">
          <p className="muted">Total Orders</p>
          <h2>{orders.length}</h2>
        </div>

        <div className="card">
          <p className="muted">Active Orders</p>
          <h2>{activeOrders.length}</h2>
        </div>

        <div className="card">
          <p className="muted">Completed Orders</p>
          <h2>
            {orders.filter(o => o.status === "completed").length}
          </h2>
        </div>
      </div>

      <section className="card" style={{ marginTop: 24 }}>
        <h2>Create New Order</h2>

        <form onSubmit={createOrder}>
          {items.map((item, index) => (
            <div
              key={index}
              style={{
                display: "flex",
                gap: 10,
                marginBottom: 12,
                alignItems: "center"
              }}
            >
              <select
                className="input"
                value={item.product}
                onChange={e =>
                  updateItem(index, "product", e.target.value)
                }
                required
              >
                <option value="">Select product</option>

                {products.map(product => (
                  <option key={product.id} value={product.id}>
                    {product.name} ({product.sku}) — ৳
                    {product.unit_price}
                  </option>
                ))}
              </select>

              <input
                className="input"
                type="number"
                min="0.01"
                step="0.01"
                value={item.quantity}
                onChange={e =>
                  updateItem(index, "quantity", e.target.value)
                }
                required
              />

              {items.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeItem(index)}
                >
                  Remove
                </button>
              )}
            </div>
          ))}

          <button type="button" onClick={addItem}>
            + Add Product
          </button>

          <div style={{ marginTop: 16 }}>
            <label>Order Notes</label>
            <textarea
              className="input"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Enter order notes..."
            />
          </div>

          <button
            type="submit"
            disabled={busy || products.length === 0}
            style={{ marginTop: 16 }}
          >
            {busy ? "Submitting..." : "Submit Order"}
          </button>
        </form>
      </section>

      <section className="card" style={{ marginTop: 24 }}>
        <h2>My Orders</h2>

        {loading ? (
          <p className="muted">Loading orders...</p>
        ) : orders.length === 0 ? (
          <p className="muted">You have no orders yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Products</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>

              <tbody>
                {orders.map(order => (
                  <tr key={order.id}>
                    <td>{order.reference}</td>

                    <td>
                      {order.lines?.map((line, i) => (
                        <div key={i}>
                          {line.product_name} × {line.quantity}
                        </div>
                      ))}
                    </td>

                    <td>৳{order.total}</td>
                    <td>{order.status}</td>

                    <td>
                      {new Date(order.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
