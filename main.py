# Importing all libraries and dependencies needed for this project
from flask import Flask, render_template, request, redirect, url_for, flash, session, abort, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_bcrypt import Bcrypt
from flask_login import UserMixin, LoginManager, login_user, logout_user, login_required, current_user
from flask_admin import Admin
from flask_admin.contrib.sqla import ModelView
from functools import wraps
import os
import stripe
from datetime import datetime, timezone
from dotenv import load_dotenv
from werkzeug.utils import secure_filename
import pytz

app = Flask(__name__)

# Loading the dotenv file to securely store my secret keys
load_dotenv()
app.config['SECRET_KEY'] = os.getenv('SECRET_KEY')
stripe.api_key = os.getenv('STRIPE_SECRET_KEY')

# Initialising the database
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///C:\\Users\\TLPY742232\\DB.Browser.for.SQLite-v3.13.1-win64\\greenfield.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)
bcrypt = Bcrypt(app)
admin = Admin(app)

# Flask Login helpers
login_manager = LoginManager(app)
login_manager.login_view = "login"
login_manager.login_message = "Please login first in order to access this page!"
login_manager.login_message_category = "danger"

UPLOAD_FOLDER = os.path.join('static', 'images', 'products')
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# Cookies
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['SESSION_COOKIE_SECURE'] = True


# Users Table - Stores each account created
class Users(db.Model, UserMixin):
    __tablename__ = "users"
    user_id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(20), unique=True, nullable=False)
    password = db.Column(db.String(60), nullable=False)
    email = db.Column(db.String(50), unique=True, nullable=False)
    delivery_address = db.Column(db.String(200), nullable=True)
    points = db.Column(db.Integer, default=0)
    is_admin =db.Column(db.Boolean, default=False)

    def __repr__(self):
        return f"<User {self.username}>"
    def get_id(self):
        return str(self.user_id)
    @property
    def id(self):
        return self.user_id

# Inventory Table - Stores each item on the order page
class Inventory(db.Model, UserMixin):
    __tablename__ = "inventory"
    product_id = db.Column(db.Integer, primary_key=True)
    product_name = db.Column(db.String(20), unique=True, nullable=False)
    price = db.Column(db.Float, nullable=False)
    points_price = db.Column(db.Float, nullable=False)
    category = db.Column(db.String(50), nullable=False)
    in_stock = db.Column(db.Boolean, default=True)
    image = db.Column(db.String(50), nullable=False, default="placeholder.png")

# Orders Table - Stores the user, what they ordered, and what type of order it is (fulfillment - collection/delivery)
class Orders(db.Model):
    __tablename__ = "orders"

    order_id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.user_id'), nullable=False)
    order_date = db.Column(db.DateTime, default=datetime.utcnow)
    order_total = db.Column(db.Float, nullable=False)
    fulfillment = db.Column(db.String(20), nullable=False)
    delivery_address = db.Column(db.String(200), nullable=True)
    status = db.Column(db.String(20), default="Pending")

    items = db.relationship("OrderItem", backref="order", cascade="all, delete-orphan")
    user = db.relationship("Users")

# Relational table to link the id's of the inventory products and the users orders
class OrderItem(db.Model):
    __tablename__ = "order_items"

    id = db.Column(db.Integer, primary_key=True)

    order_id = db.Column(db.Integer, db.ForeignKey('orders.order_id'), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey('inventory.product_id'), nullable=False)

    quantity = db.Column(db.Integer, nullable=False)
    price = db.Column(db.Float, nullable=False)

    product = db.relationship("Inventory")

def admin_required(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        if not current_user.is_authenticated or not current_user.is_admin:
            abort(403)
        return f(*args, **kwargs)
    return wrapper

# AUTO MAKE ADMIN ACC ON RUN - FOR TESTING (NOT SECURE FOR ANY RELEASE VERSIONS FOR OBVIOUS REASONS)
with app.app_context():
    db.create_all()
    os.makedirs(os.path.join('static', 'images', 'products'), exist_ok=True)

    if Users.query.filter_by(is_admin=True).first() is None:
        hashed_password = bcrypt.generate_password_hash("admin123").decode('utf-8')

        admin_user = Users(
            username="admin",
            email="admin@example.com",
            password=hashed_password,
            is_admin=True
        )
        db.session.add(admin_user)
        db.session.commit()

# BEGINNING OF ALL ROUTES FOR THE ENTIRE WEBSITE
@app.route("/admin/inventory/toggle/<int:product_id>", methods=["POST"])
@login_required
@admin_required
def admin_toggle_stock(product_id):
    product = Inventory.query.get_or_404(product_id)
    product.in_stock = not product.in_stock
    db.session.commit()
    return jsonify({"in_stock": product.in_stock})

@app.route("/admin/inventory/edit/<int:product_id>", methods=["POST"])
@login_required
@admin_required
def admin_edit_product(product_id):
    product = Inventory.query.get_or_404(product_id)
    data = request.get_json()
    product.product_name = data["product_name"]
    product.price = data["price"]
    product.points_price = data["points_price"]
    product.category = data["category"]
    product.image = data["image"]
    db.session.commit()
    return jsonify({"success": True})

@app.route("/admin/inventory/add", methods=["POST"])
@login_required
@admin_required
def admin_add_product():
    data = request.get_json()
    new_product = Inventory(
        product_name=data["product_name"],
        price=data["price"],
        points_price=data['points_price'],
        category=data["category"],
        image=data.get("image", "placeholder.png"),
        in_stock=True
    )
    db.session.add(new_product)
    db.session.commit()
    return jsonify({"success": True})

@app.route("/admin/inventory/delete/<int:product_id>", methods=["POST"])
@login_required
@admin_required
def admin_delete_product(product_id):
    product = Inventory.query.get_or_404(product_id)
    db.session.delete(product)
    db.session.commit()
    return jsonify({"success": True})

@app.route('/admin/inventory/upload-image', methods=['POST'])
@login_required
@admin_required
def upload_image():
    if 'image' not in request.files:
        return jsonify({"error": "No file provided"}), 400
    file = request.files['image']
    if file.filename == '' or not allowed_file(file.filename):
        return jsonify({"error": "Invalid file"}), 400
    filename = secure_filename(file.filename)
    file.save(os.path.join(app.config['UPLOAD_FOLDER'], filename))
    return jsonify({"success": True, "filename": filename})

@app.route('/admin/inventory/categories')
@login_required
@admin_required
def get_categories():
    categories = db.session.query(Inventory.category).distinct().all()
    return jsonify([c[0] for c in categories])

@login_manager.user_loader
def load_user(id):
    return Users.query.get(int(id))

@app.route("/")
def aboutus():
    return render_template("index.html")

@app.route("/order")
@login_required
def order():
    products = Inventory.query.all()

    catalogue = {}
    for product in products:
        if product.category not in catalogue:
            catalogue[product.category] = []
        catalogue[product.category].append({
            "id": product.product_id,
            "name": product.product_name,
            "price": f"£{product.price:.2f}",
            "image": product.image,
            "in_stock": product.in_stock
        })

    return render_template("order.html", catalogue=catalogue)

@app.route('/order/create-checkout-session', methods=['POST'])
@login_required
def create_checkout_session():
    import ast
    data = request.get_json(silent=True) or {}
    items = data.get('items') or []
    fulfillment = data.get('fulfillment') or 'collection'

    line_items = []
    order_total = 0
    order_items_data = []
    delivery_fee = 2.99

    for item in items:
        name = item['name']
        qty = item['qty']
        unit_amount = item['unitAmount']
        price_pounds = unit_amount / 100

        line_items.append({
            'price_data': {
                'currency': 'gbp',
                'product_data': {'name': name},
                'unit_amount': unit_amount,
            },
            'quantity': qty,
        })

        order_total += price_pounds * qty
        order_items_data.append({
            "name": name,
            "qty": qty,
            "price": price_pounds
        })

    if fulfillment == "delivery" and items:
        delivery_pence = int(delivery_fee * 100)
        line_items.append({
            'price_data': {
                'currency': 'gbp',
                'product_data': {'name': 'Delivery Fee'},
                'unit_amount': delivery_pence,
            },
            'quantity': 1,
        })
        order_total += delivery_fee

    try:
        order = Orders(
            user_id=current_user.user_id,
            order_total=order_total,
            fulfillment=fulfillment,
            status="Pending",
            delivery_address=current_user.delivery_address if fulfillment == "delivery" else None
        )
        db.session.add(order)
        db.session.flush()

        for item in order_items_data:
            product_name = item["name"].split(' (')[0]
            product = Inventory.query.filter_by(product_name=product_name).first()
            if not product:
                continue
            order_item = OrderItem(
                order_id=order.order_id,
                product_id=product.product_id,
                quantity=item["qty"],
                price=item["price"]
            )
            db.session.add(order_item)

        points_earned = int(order_total)
        current_user.points = min(current_user.points + points_earned, 500)

        db.session.commit()

        session_obj = stripe.checkout.Session.create(
            payment_method_types=['card'],
            line_items=line_items,
            mode='payment',
            success_url=url_for('order_success', _external=True),
            cancel_url=url_for('order', _external=True),
        )

        return jsonify({'checkout_url': session_obj.url})

    except Exception as e:
        db.session.rollback()
        print("Stripe error:", e)
        return jsonify({'error': str(e)}), 500


@app.route('/order/success')
@login_required
def order_success():
    return render_template('order_success.html')

@app.route('/order/redeem-points', methods=['POST'])
@login_required
def redeem_points():
    data = request.get_json()
    items = data.get('items', [])

    if not items:
        return jsonify({'error': 'No items'}), 400

    total_points_cost = 0
    order_items_data = []

    for item in items:
        product = Inventory.query.get(item['product_id'])
        if not product or not product.in_stock:
            return jsonify({'error': f'{item["name"]} is unavailable'}), 400
        total_points_cost += product.points_price * item['qty']
        order_items_data.append({
            "name": product.product_name,
            "qty": item['qty'],
            "price": 0,
            "product_id": product.product_id
        })

    if current_user.points < total_points_cost:
        return jsonify({'error': 'Not enough points'}), 400

    order = Orders(
        user_id=current_user.user_id,
        order_total=0,
        fulfillment=data.get('fulfillment', 'collection'),
        status="Pending",
        delivery_address=current_user.delivery_address if data.get('fulfillment') == 'delivery' else None
    )
    db.session.add(order)
    db.session.flush()

    for item in order_items_data:
        order_item = OrderItem(
            order_id=order.order_id,
            product_id=item['product_id'],
            quantity=item['qty'],
            price=0
        )
        db.session.add(order_item)

    current_user.points -= int(total_points_cost)
    db.session.commit()
    return jsonify({'success': True, 'points_remaining': current_user.points})

@app.route("/loyalty")
@login_required
def loyalty():
    return render_template("loyalty.html", points=current_user.points)

@app.route('/api/catalogue')
@login_required
def api_catalogue():
    products = Inventory.query.all()
    catalogue = {}
    for p in products:
        if p.category not in catalogue:
            catalogue[p.category] = []
        catalogue[p.category].append({
            "id": p.product_id,
            "name": p.product_name,
            "price": p.price,
            "points_price": p.points_price,
            "image": p.image,
            "in_stock": p.in_stock
        })
    return jsonify(catalogue)

@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        username = request.form['username']
        email = request.form['email']
        password = request.form['password']
        confirm = request.form['confirm_password']

        if password != confirm:
            flash("Passwords do not match.", 'danger')
            return render_template("register.html")

        hashed_password = bcrypt.generate_password_hash(password).decode('utf-8')
        checkemail = Users.query.filter_by(email=email).first()
        checkuser = Users.query.filter_by(username=username).first()

        if checkemail:
            flash("Please register using a different email.", 'danger')
            return render_template("register.html")
        elif checkuser:
            flash("Username already exists!", 'danger')
            return render_template("register.html")

        new_customer = Users(username=username, email=email, password=hashed_password)
        db.session.add(new_customer)
        db.session.commit()
        flash("Registration successful! Please log in.", 'success')

        return redirect(url_for('login'))

    return render_template('register.html')

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form['username']
        password = request.form['password']
        user = Users.query.filter_by(username=username).first()

        if user and bcrypt.check_password_hash(user.password, password):
            login_user(user)
            flash('Login successful!', 'success')
            session['user'] = username
            session.pop('_flashes', None)
            return redirect(url_for('aboutus'))
        else:
            flash('Login failed. Please check your username and password.', 'danger')
            return redirect(url_for('login'))

    return render_template('login.html')

@app.route('/logout')
@login_required
def logout():
    logout_user()
    session.pop('_flashes', None)
    session.pop('user', None)
    flash('You have been logged out.', 'danger')

    return redirect(url_for('login'))

@app.route('/admin')
@login_required
@admin_required
def admin_dashboard():
    products = Inventory.query.order_by(Inventory.category, Inventory.product_name).all()
    orders = Orders.query.order_by(Orders.order_date.desc()).all()

    return render_template('admin.html', products=products, orders=orders)

@app.route("/admin/orders/complete/<int:order_id>", methods=["POST"])
@login_required
@admin_required
def complete_order(order_id):
    order = Orders.query.get_or_404(order_id)
    order.status = "Completed"
    db.session.commit()

    return jsonify({"success": True})

@app.route("/privacy-policy")
def privacy():
    return render_template("privacy.html")

@app.route("/orderhistory")
@login_required
def orderhistory():
    orders = Orders.query\
        .filter_by(user_id=current_user.user_id)\
        .order_by(Orders.order_date.desc())\
        .all()

    uk_tz = pytz.timezone("Europe/London")
    utc = pytz.utc

    for order in orders:
        if order.order_date.tzinfo is None:
            order.order_date = utc.localize(order.order_date)
        order.order_date = order.order_date.astimezone(uk_tz)

    return render_template("orderhistory.html", orders=orders)

@app.route("/accountsettings", methods=['GET', 'POST'])
@login_required
def account_settings():

    if request.method == "POST":

        if request.form.get("delete_account"):
            password = request.form.get("delete_password")

            if not bcrypt.check_password_hash(current_user.password, password):
                flash("Incorrect password. Account not deleted.", "danger")
                return redirect(url_for('account_settings'))

            try:
                db.session.delete(current_user)
                db.session.commit()

                logout_user()
                session.clear()

                flash("Your account has been deleted.", "success")
                return redirect(url_for('aboutus'))

            except Exception as e:
                db.session.rollback()
                print(e)
                flash("Error deleting account.", "danger")
                return redirect(url_for('account_settings'))

        new_email = request.form.get('new_email')
        email_password = request.form.get('email_password')

        if new_email and email_password:

            if not bcrypt.check_password_hash(current_user.password, email_password):
                flash("Password incorrect.", "danger")
                return redirect(url_for('account_settings'))

            existing_email = Users.query.filter_by(email=new_email).first()
            if existing_email:
                flash("Email already in use.", "danger")
                return redirect(url_for('account_settings'))

            current_user.email = new_email
            db.session.commit()
            flash("Email updated successfully!", "success")

        current_password = request.form.get('current_password')
        new_password = request.form.get('new_password')

        if current_password and new_password:
            if not bcrypt.check_password_hash(current_user.password, current_password):
                flash("Current password is incorrect.", "danger")
                return redirect(url_for('account_settings'))

            hashed = bcrypt.generate_password_hash(new_password).decode('utf-8')
            current_user.password = hashed
            db.session.commit()
            flash("Password updated successfully!", "success")

        postcode = request.form.get('postcode', '').strip()
        house_number = request.form.get('house_number', '').strip()
        address_changed = False

        if postcode or house_number:
            if postcode and house_number:
                current_user.delivery_address = f"{postcode} {house_number}"
                db.session.commit()
                flash("Delivery address updated!", "success")
                address_changed = True
            else:
                flash("Please enter both a postcode and house number.", "danger")
                return redirect(url_for('account_settings'))
            if not any([new_email, new_password, address_changed]):
                flash("No changes submitted.", "danger")
                return redirect(url_for('account_settings'))


    return render_template('accountsettings.html')

if __name__ == "__main__":
    with app.app_context():
        db.create_all()
    app.run(debug=True)