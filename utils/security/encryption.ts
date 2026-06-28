import crypto from "crypto";

// Encryption configurations
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const SALT_LENGTH = 16;
const KEY_LENGTH = 32;
const ITERATIONS = 10000;

// Derives a cryptographic key from an environment secret or fallback
function getEncryptionKey(salt: Buffer): Buffer {
  const secret = process.env.ENCRYPTION_SECRET || process.env.DATABASE_URL || "default-secret-interviewai-key-secure";
  return crypto.pbkdf2Sync(secret, salt, ITERATIONS, KEY_LENGTH, "sha256");
}

/**
 * Encrypts a plain text string using AES-256-GCM.
 * Output format: salt:iv:authTag:ciphertext (all hex encoded)
 */
export function encrypt(text: string): string {
  if (!text) return "";
  
  try {
    const salt = crypto.randomBytes(SALT_LENGTH);
    const iv = crypto.randomBytes(IV_LENGTH);
    const key = getEncryptionKey(salt);
    
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    let encrypted = cipher.update(text, "utf8", "hex");
    encrypted += cipher.final("hex");
    
    const authTag = cipher.getAuthTag().toString("hex");
    
    return `${salt.toString("hex")}:${iv.toString("hex")}:${authTag}:${encrypted}`;
  } catch (err) {
    console.error("Encryption error:", err);
    throw new Error("Failed to encrypt sensitive data.");
  }
}

/**
 * Decrypts a ciphertext string created by encrypt().
 */
export function decrypt(ciphertext: string): string {
  if (!ciphertext) return "";
  
  // If the ciphertext doesn't match our format, return it as-is (e.g. legacy cleartext)
  const parts = ciphertext.split(":");
  if (parts.length !== 4) {
    return ciphertext;
  }
  
  try {
    const salt = Buffer.from(parts[0], "hex");
    const iv = Buffer.from(parts[1], "hex");
    const authTag = Buffer.from(parts[2], "hex");
    const encryptedText = parts[3];
    
    const key = getEncryptionKey(salt);
    
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encryptedText, "hex", "utf8");
    decrypted += decipher.final("utf8");
    
    return decrypted;
  } catch (err) {
    console.error("Decryption error:", err);
    // Return original ciphertext to prevent crashing if old data is read
    return ciphertext;
  }
}

/**
 * Masks an email address for safe display/logging.
 * e.g., candidate@domain.com -> c*******e@domain.com
 */
export function maskEmail(email: string): string {
  if (!email) return "";
  const parts = email.split("@");
  if (parts.length !== 2) return email;
  
  const [local, domain] = parts;
  if (local.length <= 2) {
    return `${local[0]}*@${domain}`;
  }
  
  return `${local[0]}${"*".repeat(local.length - 2)}${local[local.length - 1]}@${domain}`;
}

/**
 * Masks a phone number.
 * e.g. +1234567890 -> +1******890
 */
export function maskPhoneNumber(phone: string): string {
  if (!phone) return "";
  if (phone.length <= 4) return "****";
  return `${phone.substring(0, 2)}${"*".repeat(phone.length - 5)}${phone.substring(phone.length - 3)}`;
}
