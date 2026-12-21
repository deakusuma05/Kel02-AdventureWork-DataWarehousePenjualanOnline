<%@ page session="true" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isErrorPage="true" %>
<%--
  Kelompok 02 fail-closed error page. It never prints exception classes,
  stack traces, SQL, hostnames or credentials. The JPivot RequestFilter
  forwards here with the original request; the visitor only sees a generic
  message.
--%>
<html>
<head>
  <meta charset="UTF-8">
  <title>JPivot - permintaan gagal</title>
</head>
<body>
  <h2>Permintaan JPivot tidak dapat diproses.</h2>
  <p>Periksa kembali daftar query resmi Kelompok 02 atau hubungi pengelola aplikasi.</p>
  <p><a href="kel02-olap.html">Daftar query Kelompok 02</a></p>
</body>
</html>
