<?php

// Vercel entry point (vercel-php runtime). vercel.json routes /api/* here;
// the real front controller lives in the backend folder.
require __DIR__ . '/../backend/public/index.php';
