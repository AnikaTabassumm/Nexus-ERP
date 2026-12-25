
"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

type Product = {
    id: number;
    sku: string;
    name: string;
    unit_price: string;
    is_active: boolean;
};

type Warehouse = {
    id: number;
    name: string;
    code: string;
    location: string;
};

type StockRow = {
    product_id: number;
    sku: string;
    product_name: string;
    warehouse_id: number;
    warehouse_name: string;
    stock_in: string;
    stock_out: string;
    available_quantity: string;
    adjustments_pending_review: boolean;
};

type InventoryTransaction = {
    id: number;
    product: number;
    warehouse: number;
    kind: "in" | "out" | "adjustment";
    quantity: string;
    note: string;
    created_at: string;
};

function getList(response: any): any[] {
    if (Array.isArray(response)) return response;
    return response?.results || [];
}

function getErrorMessage(error: any): string {
    const message = error?.message || "Something went wrong.";

    try {
        const parsed = JSON.parse(message);

        if (Array.isArray(parsed)) return parsed.join(", ");
        if (typeof parsed === "string") return parsed;

        return Object.values(parsed).flat().join(", ");
    } catch {
        return message;
    }
}

export default function Inventory() {
    const [products, setProducts] = useState<Product[]>([]);
    const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
    const [stock, setStock] = useState<StockRow[]>([]);
    const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);

    const [productId, setProductId] = useState("");
    const [warehouseId, setWarehouseId] = useState("");
    const [kind, setKind] = useState<"in" | "out">("in");
    const [quantity, setQuantity] = useState("");
    const [note, setNote] = useState("");

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [productResponse, warehouseResponse, stockResponse, historyResponse] =
                await Promise.all([
                    api("/products/"),
                    api("/warehouses/"),
                    api("/inventory/stock-summary/"),
                    api("/inventory/")
                ]);

            const productList = getList(productResponse);
            const warehouseList = getList(warehouseResponse);

            setProducts(productList);
            setWarehouses(warehouseList);
            setStock(getList(stockResponse));
            setTransactions(getList(historyResponse));

            setProductId((current) =>
                current || (productList.length ? String(productList[0].id) : "")
            );

            setWarehouseId((current) =>
                current || (warehouseList.length ? String(warehouseList[0].id) : "")
            );
        } catch (err: any) {
            setError(getErrorMessage(err));
            throw err;
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData().catch(() => { });
    }, [loadData]);

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (!productId || !warehouseId) {
            setError("Please select a product and warehouse.");
            return;
        }

        if (!quantity || Number(quantity) <= 0) {
            setError("Please enter a quantity greater than zero.");
            return;
        }

        setSaving(true);

        try {
            await api("/inventory/", {
                method: "POST",
                body: JSON.stringify({
                    product: Number(productId),
                    warehouse: Number(warehouseId),
                    kind,
                    quantity,
                    note
                })
            });

            setQuantity("");
            setNote("");

            await loadData();

            setSuccess(
                kind === "in"
                    ? "Stock received successfully."
                    : "Stock issued successfully."
            );
        } catch (err: any) {
            setError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    const selectedProduct = products.find(
        (product) => product.id === Number(productId)
    );

    const availableStock = stock
        .filter(
            (item) =>
                item.product_id === Number(productId) &&
                item.warehouse_id === Number(warehouseId)
        )
        .reduce(
            (total, item) => total + Number(item.available_quantity),
            0
        );

    return (
        <main className="main">
            <a href="/dashboard">← Dashboard</a>

            <h1 style={{ marginTop: 20 }}>Inventory Management</h1>

            <p className="muted">
                Manage products, stock movements and warehouse balances.
            </p>

            {error && (
                <div className="error" style={{ marginBottom: 16 }}>
                    {error}
                </div>
            )}

            {success && (
                <p style={{ color: "green", marginBottom: 16 }}>
                    {success}
                </p>
            )}

            {/* Stock movement form */}
            <div className="card" style={{ marginBottom: 24 }}>
                <h2>Record Stock Movement</h2>

                <form onSubmit={handleSubmit}>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                            gap: 16,
                            marginTop: 16
                        }}
                    >
                        <label>
                            <strong>Movement Type</strong>
                            <select
                                value={kind}
                                onChange={(e) =>
                                    setKind(e.target.value as "in" | "out")
                                }
                                style={fieldStyle}
                            >
                                <option value="in">Stock In (Receive)</option>
                                <option value="out">Stock Out (Issue)</option>
                            </select>
                        </label>

                        <label>
                            <strong>Product</strong>
                            <select
                                value={productId}
                                onChange={(e) => setProductId(e.target.value)}
                                required
                                style={fieldStyle}
                            >
                                {products.map((product) => (
                                    <option key={product.id} value={product.id}>
                                        {product.sku} - {product.name}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            <strong>Warehouse</strong>
                            <select
                                value={warehouseId}
                                onChange={(e) => setWarehouseId(e.target.value)}
                                required
                                style={fieldStyle}
                            >
                                {warehouses.map((warehouse) => (
                                    <option key={warehouse.id} value={warehouse.id}>
                                        {warehouse.name}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            <strong>Quantity</strong>
                            <input
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={quantity}
                                onChange={(e) => setQuantity(e.target.value)}
                                placeholder="Enter quantity"
                                required
                                style={fieldStyle}
                            />
                        </label>

                        <label>
                            <strong>Note (Optional)</strong>
                            <input
                                type="text"
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                placeholder="Reason or reference"
                                maxLength={255}
                                style={fieldStyle}
                            />
                        </label>
                    </div>

                    {kind === "out" && (
                        <p className="muted" style={{ marginTop: 12 }}>
                            Available stock in this warehouse:{" "}
                            <strong>{availableStock}</strong>
                        </p>
                    )}

                    {selectedProduct && (
                        <p className="muted" style={{ marginTop: 8 }}>
                            Selected product: {selectedProduct.name}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={
                            saving ||
                            loading ||
                            !products.length ||
                            !warehouses.length
                        }
                        style={{
                            marginTop: 18,
                            padding: "10px 20px",
                            cursor: saving ? "not-allowed" : "pointer"
                        }}
                    >
                        {saving
                            ? "Saving..."
                            : kind === "in"
                                ? "Receive Stock"
                                : "Issue Stock"}
                    </button>
                </form>
            </div>

            {/* Stock balances */}
            <div className="card" style={{ marginBottom: 24 }}>
                <h2>Product Stock Balances</h2>

                {loading ? (
                    <p className="muted">Loading inventory...</p>
                ) : (
                    <div style={{ overflowX: "auto" }}>
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>SKU</th>
                                    <th>Product</th>
                                    <th>Unit Price</th>
                                    <th>Stock In</th>
                                    <th>Stock Out</th>
                                    <th>Available</th>
                                    <th>Warehouse</th>
                                    <th>Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {products.map((product) => {
                                    const balances = stock.filter(
                                        (item) => item.product_id === product.id
                                    );

                                    const stockIn = balances.reduce(
                                        (total, item) =>
                                            total + Number(item.stock_in),
                                        0
                                    );

                                    const stockOut = balances.reduce(
                                        (total, item) =>
                                            total + Number(item.stock_out),
                                        0
                                    );

                                    const available = stockIn - stockOut;

                                    const warehouseNames = [
                                        ...new Set(
                                            balances.map(
                                                (item) => item.warehouse_name
                                            )
                                        )
                                    ];

                                    const hasAdjustments = balances.some(
                                        (item) =>
                                            item.adjustments_pending_review
                                    );

                                    return (
                                        <tr key={product.id}>
                                            <td>{product.sku}</td>
                                            <td>{product.name}</td>
                                            <td>{product.unit_price}</td>
                                            <td>{stockIn}</td>
                                            <td>{stockOut}</td>
                                            <td>
                                                <strong>{available}</strong>
                                                {hasAdjustments && (
                                                    <p className="error">
                                                        Adjustment needs review
                                                    </p>
                                                )}
                                            </td>
                                            <td>
                                                {warehouseNames.length
                                                    ? warehouseNames.join(", ")
                                                    : "No stock recorded"}
                                            </td>
                                            <td>
                                                {product.is_active
                                                    ? "Active"
                                                    : "Inactive"}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>

                        {!products.length && (
                            <p className="muted">No products found.</p>
                        )}
                    </div>
                )}

                <p className="muted">
                    Available stock = Stock In − Stock Out.
                    Adjustments are excluded until their direction is confirmed.
                </p>
            </div>

            {/* Transaction history */}
            <div className="card">
                <h2>Inventory Transaction History</h2>

                {loading ? (
                    <p className="muted">Loading transactions...</p>
                ) : (
                    <div style={{ overflowX: "auto" }}>
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Product</th>
                                    <th>Warehouse</th>
                                    <th>Movement</th>
                                    <th>Quantity</th>
                                    <th>Note</th>
                                </tr>
                            </thead>

                            <tbody>
                                {transactions.map((tx) => {
                                    const product = products.find(
                                        (item) => item.id === Number(tx.product)
                                    );

                                    const warehouse = warehouses.find(
                                        (item) => item.id === Number(tx.warehouse)
                                    );

                                    return (
                                        <tr key={tx.id}>
                                            <td>
                                                {new Date(
                                                    tx.created_at
                                                ).toLocaleString()}
                                            </td>
                                            <td>
                                                {product?.name || `Product #${tx.product}`}
                                            </td>
                                            <td>
                                                {warehouse?.name || `Warehouse #${tx.warehouse}`}
                                            </td>
                                            <td>
                                                {tx.kind === "in"
                                                    ? "Stock In"
                                                    : tx.kind === "out"
                                                        ? "Stock Out"
                                                        : "Adjustment"}
                                            </td>
                                            <td>{tx.quantity}</td>
                                            <td>{tx.note || "—"}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>

                        {!transactions.length && (
                            <p className="muted">
                                No inventory transactions recorded yet.
                            </p>
                        )}
                    </div>
                )}
            </div>
        </main>
    );
}

const fieldStyle: React.CSSProperties = {
    display: "block",
    width: "100%",
    padding: "10px",
    marginTop: 8,
    border: "1px solid #ccc",
    borderRadius: 6,
    background: "transparent"
};
