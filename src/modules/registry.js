import { LayoutDashboard, TrendingUp, ShoppingCart, Boxes, Factory, ShieldCheck, Wrench, Landmark, Truck } from 'lucide-react'

// source: where the module's figures come from.
//   erp   – read from the ERP snapshot
//   mixed – ERP figures plus modelled ones, marked "Est." / "Modelled"
//   model – modelled from ERP sales and purchases (no shop-floor data in the ERP)
export const MODULES = [
  { id: 'overview', label: 'Overview', title: 'Executive overview', icon: LayoutDashboard, blurb: 'Sales, schedules, purchases and plant health', source: 'mixed' },
  { id: 'sales', label: 'Sales', title: 'Sales', icon: TrendingUp, blurb: 'Invoiced sales, customer schedules, customers and products', source: 'erp' },
  { id: 'purchase', label: 'Purchase', title: 'Purchase', icon: ShoppingCart, blurb: 'Purchases by type, against sales, and suppliers', source: 'mixed' },
  { id: 'inventory', label: 'Inventory', title: 'Inventory', icon: Boxes, blurb: 'Raw material, WIP, finished goods and shortages', source: 'model' },
  { id: 'production', label: 'Production', title: 'Production', icon: Factory, blurb: 'Output, OEE and line capacity', source: 'model' },
  { id: 'quality', label: 'Quality', title: 'Quality', icon: ShieldCheck, blurb: 'Complaints, rejections, defects and calibration', source: 'mixed' },
  { id: 'maintenance', label: 'Maintenance', title: 'Maintenance', icon: Wrench, blurb: 'Breakdown register, machine health and downtime', source: 'mixed' },
  { id: 'finance', label: 'Finance', title: 'Finance', icon: Landmark, blurb: 'Revenue, GST, costs, profitability and receivables', source: 'mixed' },
  { id: 'dispatch', label: 'Dispatch', title: 'Dispatch', icon: Truck, blurb: 'Dispatched value, schedule fulfilment and open lines', source: 'mixed' },
]

export const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m]))
