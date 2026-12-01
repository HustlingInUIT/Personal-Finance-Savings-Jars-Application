package com.finance.backend.security;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public final class JwtService {
    private final byte[] secret;

    public JwtService() {
        String configured = System.getenv("APP_AUTH_SECRET");
        String secretText = configured == null || configured.isBlank()
                ? UUID.randomUUID().toString()
                : configured;
        this.secret = secretText.getBytes(StandardCharsets.UTF_8);
    }

    public String createToken(Long userId, String username) {
        long expiresAt = Instant.now().plusSeconds(24 * 60 * 60).getEpochSecond();
        String payload = Base64.getUrlEncoder().withoutPadding().encodeToString(
                ("{\"sub\":\"" + userId + "\",\"username\":\"" + escape(username)
                        + "\",\"exp\":" + expiresAt + "}").getBytes(StandardCharsets.UTF_8));
        String header = Base64.getUrlEncoder().withoutPadding().encodeToString(
                "{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
        String unsigned = header + "." + payload;
        return unsigned + "." + sign(unsigned);
    }

    public Long validateToken(String token) {
        if (token == null) return null;
        String[] parts = token.split("\\.");
        if (parts.length != 3) return null;
        if (!constantTimeEquals(parts[2], sign(parts[0] + "." + parts[1]))) return null;
        try {
            String payloadJson = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
            long exp = Long.parseLong(payloadJson.replaceAll(".*\\\"exp\\\":(\\d+).*", "$1"));
            if (Instant.now().getEpochSecond() >= exp) return null;
            String sub = payloadJson.replaceAll(".*\\\"sub\\\":\\\"([^\\\"]+)\\\".*", "$1");
            return Long.parseLong(sub);
        } catch (Exception ex) {
            return null;
        }
    }

    private String sign(String value) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(mac.doFinal(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException("Không thể tạo token", ex);
        }
    }

    private boolean constantTimeEquals(String left, String right) {
        if (left.length() != right.length()) return false;
        int diff = 0;
        for (int i = 0; i < left.length(); i++) diff |= left.charAt(i) ^ right.charAt(i);
        return diff == 0;
    }

    private String escape(String value) {
        return value == null ? "" : value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
