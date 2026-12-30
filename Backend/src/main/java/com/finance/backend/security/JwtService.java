package com.finance.backend.security;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public final class JwtService {
    private static final Logger log = LoggerFactory.getLogger(JwtService.class);
    private static final int MIN_SECRET_LENGTH = 32;

    // Hỗ trợ cả token cũ chưa có trường "ver" (mặc định 0) để không văng user khi vừa nâng cấp
    private static final Pattern PAYLOAD_PATTERN =
            Pattern.compile("^\\{\"sub\":\"(\\d+)\",\"username\":\".*\",\"exp\":(\\d+)(?:,\"ver\":(\\d+))?\\}$", Pattern.DOTALL);

    public record TokenClaims(Long userId, int tokenVersion) {}

    private final byte[] secret;

    public JwtService(@Value("${app.auth.secret:}") String configuredSecret,
                      @Value("${app.auth.secret-file:.auth-secret}") String secretFile) {
        this.secret = resolveSecret(configuredSecret, secretFile).getBytes(StandardCharsets.UTF_8);
    }

    private static String resolveSecret(String configured, String secretFile) {
        if (configured != null && !configured.isBlank()) {
            if (configured.length() < MIN_SECRET_LENGTH) {
                log.warn("APP_AUTH_SECRET ngắn hơn {} ký tự — nên dùng secret dài hơn.", MIN_SECRET_LENGTH);
            }
            return configured;
        }

        Path path = Path.of(secretFile);
        try {
            if (Files.exists(path)) {
                String saved = Files.readString(path, StandardCharsets.UTF_8).trim();
                if (!saved.isEmpty()) return saved;
            }
            String generated = generateSecret();
            Files.writeString(path, generated, StandardCharsets.UTF_8);
            log.warn("Chưa cấu hình APP_AUTH_SECRET. Đã tạo secret mới và lưu tại {}. "
                    + "Môi trường production nên đặt biến APP_AUTH_SECRET.", path.toAbsolutePath());
            return generated;
        } catch (IOException ex) {
            log.error("Không thể đọc/ghi file secret {} — dùng secret tạm thời, "
                    + "token sẽ mất hiệu lực khi restart.", path.toAbsolutePath(), ex);
            return generateSecret();
        }
    }

    private static String generateSecret() {
        byte[] random = new byte[48];
        new SecureRandom().nextBytes(random);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(random);
    }

    public String createToken(Long userId, String username, int tokenVersion) {
        long expiresAt = Instant.now().plusSeconds(24 * 60 * 60).getEpochSecond();
        String payload = Base64.getUrlEncoder().withoutPadding().encodeToString(
                ("{\"sub\":\"" + userId + "\",\"username\":\"" + escape(username)
                        + "\",\"exp\":" + expiresAt + ",\"ver\":" + tokenVersion + "}").getBytes(StandardCharsets.UTF_8));
        String header = Base64.getUrlEncoder().withoutPadding().encodeToString(
                "{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
        String unsigned = header + "." + payload;
        return unsigned + "." + sign(unsigned);
    }

    public TokenClaims validateTokenClaims(String token) {
        if (token == null) return null;
        String[] parts = token.split("\\.");
        if (parts.length != 3) return null;
        if (!constantTimeEquals(parts[2], sign(parts[0] + "." + parts[1]))) return null;
        try {
            String payloadJson = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
            Matcher matcher = PAYLOAD_PATTERN.matcher(payloadJson);
            if (!matcher.matches()) return null;
            long userId = Long.parseLong(matcher.group(1));
            long exp = Long.parseLong(matcher.group(2));
            int version = matcher.group(3) == null ? 0 : Integer.parseInt(matcher.group(3));
            if (Instant.now().getEpochSecond() >= exp) return null;
            return new TokenClaims(userId, version);
        } catch (Exception ex) {
            return null;
        }
    }

    public Long validateToken(String token) {
        TokenClaims claims = validateTokenClaims(token);
        return claims == null ? null : claims.userId();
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
