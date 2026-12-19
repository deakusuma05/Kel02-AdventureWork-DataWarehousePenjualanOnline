<%@ page session="true" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<html>
<head>
  <meta charset="UTF-8">
  <title>JPivot sedang memproses</title>
  <meta http-equiv="refresh" content="1; URL=<c:out value="${requestSynchronizer.resultURI}"/>">
</head>
<body>
  <h2>JPivot sedang memproses permintaan sebelumnya.</h2>
  <p>Klik <a href="<c:out value="${requestSynchronizer.resultURI}"/>">di sini</a> jika browser tidak mengalihkan otomatis.</p>
</body>
</html>
