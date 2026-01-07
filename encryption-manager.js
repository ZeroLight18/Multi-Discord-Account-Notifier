const CryptoJS = require('crypto-js');

class EncryptionManager {
    constructor() {
        this.password = null;
    }

    /**
     * Set the encryption password
     * @param {string} password - The password to use for encryption
     */
    setPassword(password) {
        this.password = password;
    }

    /**
     * Encrypt a string using AES-256
     * @param {string} text - The text to encrypt
     * @returns {string} - The encrypted text
     */
    encrypt(text) {
        if (!this.password) {
            throw new Error('Encryption password not set');
        }
        return CryptoJS.AES.encrypt(text, this.password).toString();
    }

    /**
     * Decrypt a string using AES-256
     * @param {string} encryptedText - The encrypted text
     * @returns {string} - The decrypted text
     */
    decrypt(encryptedText) {
        if (!this.password) {
            throw new Error('Encryption password not set');
        }
        try {
            const bytes = CryptoJS.AES.decrypt(encryptedText, this.password);
            const decrypted = bytes.toString(CryptoJS.enc.Utf8);
            if (!decrypted) {
                throw new Error('Decryption failed - incorrect password');
            }
            return decrypted;
        } catch (error) {
            throw new Error('Decryption failed - incorrect password or corrupted data');
        }
    }

    /**
     * Encrypt an account object
     * @param {Object} account - The account object to encrypt
     * @returns {Object} - The account object with encrypted token
     */
    encryptAccount(account) {
        return {
            ...account,
            token: this.encrypt(account.token),
            encrypted: true
        };
    }

    /**
     * Decrypt an account object
     * @param {Object} account - The account object to decrypt
     * @returns {Object} - The account object with decrypted token
     */
    decryptAccount(account) {
        if (!account.encrypted) {
            return account;
        }
        return {
            ...account,
            token: this.decrypt(account.token),
            encrypted: false
        };
    }
}

module.exports = new EncryptionManager();
