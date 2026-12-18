import { db } from "../database/db.js";

// Keep the SQL inserts in one place so the 60-day loop is easier to read.
export function prepareStatements() {
  return {
    run: db.prepare(
      "INSERT INTO runs(id,created_at,status,submitted,seed,config_json,opening_stock_cents,opening_cash_cents,closing_cash_cents) VALUES(?,?,?,?,?,?,?,?,?)",
    ),
    product: db.prepare("INSERT INTO products VALUES(?,?,?,?,?,?,?,?,?,?)"),
    batch: db.prepare(
      "INSERT INTO batches(run_id,product_id,received_day,expiry_day,quantity,source) VALUES(?,?,?,?,?,?)",
    ),
    event: db.prepare(
      "INSERT INTO inventory_events(run_id,day,product_id,batch_id,kind,qty,unit_cost_cents,ref_id) VALUES(?,?,?,?,?,?,?,?)",
    ),
    customer: db.prepare(
      "INSERT INTO customers(run_id,day,mission,period,requested_units,missed_units,purchased_units) VALUES(?,?,?,?,?,?,?)",
    ),
    missed: db.prepare(
      "INSERT INTO missed_requests(run_id,day,customer_id,product_id,qty,reason) VALUES(?,?,?,?,?,?)",
    ),
    transaction: db.prepare(
      "INSERT INTO transactions(run_id,day,customer_id,mission,period,units,total_cents,cogs_cents) VALUES(?,?,?,?,?,?,?,?)",
    ),
    item: db.prepare(
      "INSERT INTO transaction_items(transaction_id,run_id,day,product_id,batch_id,qty,unit_price_cents,unit_cost_cents) VALUES(?,?,?,?,?,?,?,?)",
    ),
    order: db.prepare(
      "INSERT INTO orders(run_id,placed_day,arrival_day,cost_cents) VALUES(?,?,?,?)",
    ),
    orderItem: db.prepare(
      "INSERT INTO order_items(order_id,run_id,product_id,qty,unit_cost_cents) VALUES(?,?,?,?,?)",
    ),
    brain: db.prepare(
      "INSERT INTO brain_events(run_id,day,product_id,condition,action,detail,outcome) VALUES(?,?,?,?,?,?,?)",
    ),
    day: db.prepare("INSERT INTO days VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"),
    stock: db.prepare("INSERT INTO daily_stock VALUES(?,?,?,?)"),
    finish: db.prepare(
      "UPDATE runs SET status=?, closing_cash_cents=? WHERE id=?",
    ),
    unsetSubmitted: db.prepare("UPDATE runs SET submitted=0 WHERE submitted=1"),
  };
}
