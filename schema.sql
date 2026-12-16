CREATE DATABASE electronics_shop;
USE electronics_shop;

CREATE TABLE users (id INT AUTO_INCREMENT PRIMARY KEY, email VARCHAR(255) UNIQUE, password_hash VARCHAR(255), role ENUM('user','admin') DEFAULT 'user');
CREATE TABLE categories (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(255) UNIQUE);
CREATE TABLE brands (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(255) UNIQUE);
CREATE TABLE products (id INT AUTO_INCREMENT PRIMARY KEY, category_id INT, brand_id INT, name VARCHAR(255), price DECIMAL(10,2), stock INT DEFAULT 0, FOREIGN KEY (category_id) REFERENCES categories(id), FOREIGN KEY (brand_id) REFERENCES brands(id));
CREATE TABLE product_images (id INT AUTO_INCREMENT PRIMARY KEY, product_id INT, url VARCHAR(500), FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE);
CREATE TABLE cart_items (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT, product_id INT, quantity INT, UNIQUE (user_id, product_id), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE);
CREATE TABLE orders (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT, total DECIMAL(10,2), status ENUM('new','paid','shipped','delivered','cancelled') DEFAULT 'new', FOREIGN KEY (user_id) REFERENCES users(id));
CREATE TABLE order_items (id INT AUTO_INCREMENT PRIMARY KEY, order_id INT, product_id INT, quantity INT, price DECIMAL(10,2), FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE, FOREIGN KEY (product_id) REFERENCES products(id));
CREATE TABLE reviews (id INT AUTO_INCREMENT PRIMARY KEY, product_id INT, user_id INT, rating TINYINT, UNIQUE (user_id, product_id), FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE);