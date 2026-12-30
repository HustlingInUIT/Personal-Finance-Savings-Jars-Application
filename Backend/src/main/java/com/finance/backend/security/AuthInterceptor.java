package com.finance.backend.security;

import com.finance.backend.entity.UserAccount;
import com.finance.backend.repository.UserAccountRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

@Component
public class AuthInterceptor implements HandlerInterceptor {
    private final JwtService jwtService;
    private final UserAccountRepository userAccountRepository;

    public AuthInterceptor(JwtService jwtService, UserAccountRepository userAccountRepository) {
        this.jwtService = jwtService;
        this.userAccountRepository = userAccountRepository;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws IOException {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) return true;

        String authorization = request.getHeader("Authorization");
        if (authorization != null && authorization.startsWith("Bearer ")) {
            JwtService.TokenClaims claims = jwtService.validateTokenClaims(authorization.substring(7));
            if (claims != null) {
                Optional<UserAccount> userOpt = userAccountRepository.findById(claims.userId());
                if (userOpt.isPresent()) {
                    int currentVersion = userOpt.get().getTokenVersion() == null ? 0 : userOpt.get().getTokenVersion();
                    if (claims.tokenVersion() == currentVersion) {
                        request.setAttribute("authenticatedUserId", claims.userId());
                        return true;
                    }
                    writeUnauthorized(response, "Mật khẩu đã được thay đổi. Vui lòng đăng nhập lại.");
                    return false;
                }
            }
        }

        writeUnauthorized(response, "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
        return false;
    }

    private void writeUnauthorized(HttpServletResponse response, String message) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType("application/json");
        response.getWriter().write("{\"message\":\"" + message + "\"}");
    }
}
