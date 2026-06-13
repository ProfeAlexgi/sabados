const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const qrcode = require('qrcode');
const db = require('../db');

const JWT_SECRET = 'supersecret_for_demo';

// REGISTRO DE USUARIO
router.post('/register', async (req, res) => {
    const { name, address, phone, dob, username, password } = req.body;

    try {
        if (!name || !username || !password) {
            return res.status(400).json({
                error: 'Faltan campos obligatorios'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const secret = speakeasy.generateSecret({
            name: `Sabados (${username})`
        });

        const fechaNacimiento = dob && dob.trim() !== '' ? dob : null;

        const [result] = await db.execute(
            `INSERT INTO users 
            (name, address, phone, dob, username, password, two_factor_secret) 
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                name,
                address || '',
                phone || '',
                fechaNacimiento,
                username,
                hashedPassword,
                secret.base32
            ]
        );

        const qrCode = await qrcode.toDataURL(secret.otpauth_url);

        res.status(201).json({
            message: 'Usuario registrado correctamente',
            userId: result.insertId,
            qrCode: qrCode,
            secret: secret.base32
        });

    } catch (error) {
        console.error('Error en registro:', error);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({
                error: 'El nombre de usuario ya existe'
            });
        }

        res.status(500).json({
            error: 'Error de base de datos',
            details: error.message
        });
    }
});

// LOGIN PASO 1
router.post('/login', async (req, res) => {
    const { username, password } = req.body;

    try {
        if (!username || !password) {
            return res.status(400).json({
                error: 'Usuario y contraseña son obligatorios'
            });
        }

        const [users] = await db.execute(
            'SELECT * FROM users WHERE username = ?',
            [username]
        );

        const user = users[0];

        if (!user) {
            return res.status(401).json({
                error: 'Credenciales inválidas'
            });
        }

        const passwordValid = await bcrypt.compare(password, user.password);

        if (!passwordValid) {
            return res.status(401).json({
                error: 'Credenciales inválidas'
            });
        }

        res.json({
            message: 'Primer paso completado',
            userId: user.id
        });

    } catch (error) {
        console.error('Error en login:', error);

        res.status(500).json({
            error: 'Error de base de datos',
            details: error.message
        });
    }
});

// VERIFICACIÓN 2FA
router.post('/verify-2fa', async (req, res) => {
    const { userId, token } = req.body;

    try {
        if (!userId || !token) {
            return res.status(400).json({
                error: 'Faltan datos para verificar'
            });
        }

        const [users] = await db.execute(
            'SELECT * FROM users WHERE id = ?',
            [userId]
        );

        const user = users[0];

        if (!user) {
            return res.status(404).json({
                error: 'Usuario no encontrado'
            });
        }

        const verified = speakeasy.totp.verify({
            secret: user.two_factor_secret,
            encoding: 'base32',
            token: token,
            window: 1
        });

        if (!verified) {
            return res.status(401).json({
                error: 'Código 2FA inválido'
            });
        }

        const jwtToken = jwt.sign(
            {
                id: user.id,
                username: user.username
            },
            JWT_SECRET,
            {
                expiresIn: '1h'
            }
        );

        res.json({
            message: 'Login exitoso',
            token: jwtToken
        });

    } catch (error) {
        console.error('Error en verificación 2FA:', error);

        res.status(500).json({
            error: 'Error de base de datos',
            details: error.message
        });
    }
});

module.exports = router;