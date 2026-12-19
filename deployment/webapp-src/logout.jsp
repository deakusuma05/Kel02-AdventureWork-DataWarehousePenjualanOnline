<%@ page session="true" contentType="text/plain; charset=UTF-8" pageEncoding="UTF-8" %><%
  // Explicit logout: invalidate the authenticated session and redirect to the
  // public landing page. The session cookie value is never reusable after this.
  javax.servlet.http.HttpSession current = request.getSession(false);
  if (current != null) { current.invalidate(); }
  response.setHeader("Cache-Control", "no-store");
  response.sendRedirect("login.html?logout=1");
%>
