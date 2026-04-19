<?php
/**
 * TaskMaster API (PHP version)
 * Handles all CRUD operations for tasks, settings, streaks, and scores.
 */

// Enable error reporting for debugging (REDUCED for production)
ini_set('display_errors', 0); // Disable in production
ini_set('display_startup_errors', 0);
error_reporting(E_ALL & ~E_NOTICE & ~E_DEPRECATED); // Log but don't show

// Enable session management
session_start([
    'cookie_httponly' => true,
    'cookie_samesite' => 'Strict',
    'cookie_lifetime' => 0, // 0 = end of session (browser close)
    'gc_maxlifetime' => 2592000, // 30 days
]);

// Set default timezone to UTC or your preferred one
date_default_timezone_set('UTC');

// CORS Settings - default to same-origin and allow explicit override in production.
$requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigin = getenv('TASKMASTER_ALLOWED_ORIGIN') ?: '';
if ($allowedOrigin !== '') {
    if ($requestOrigin === $allowedOrigin) {
        header("Access-Control-Allow-Origin: $requestOrigin");
    }
} elseif ($requestOrigin !== '') {
    $originHost = parse_url($requestOrigin, PHP_URL_HOST);
    $serverHost = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
    if ($originHost && $serverHost && strcasecmp($originHost, $serverHost) === 0) {
        header("Access-Control-Allow-Origin: $requestOrigin");
    }
}
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header('Access-Control-Allow-Credentials: true');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

header('Content-Type: application/json');

// Get database path (absolute)
$db_file = __DIR__ . DIRECTORY_SEPARATOR . 'database.db';
$is_new_db = !file_exists($db_file);

// Connect to SQLite
try {
    $pdo = new PDO('sqlite:' . $db_file);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Database connection failed: ' . $e->getMessage()]);
    exit;
}

function utc_now_iso() {
    return gmdate('Y-m-d\TH:i:s\Z');
}

function utc_now_display() {
    return gmdate('Y-m-d H:i:s');
}

// Function to initialize database schema
function initDB($pdo) {
    try {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS user (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username VARCHAR(50) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                display_name VARCHAR(100),
                is_online INTEGER DEFAULT 0,
                is_admin INTEGER DEFAULT 0,
                last_login_at DATETIME,
                last_logout_at DATETIME,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS task (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                title VARCHAR(200) NOT NULL,
                description TEXT,
                status VARCHAR(20) DEFAULT 'incomplete',
                list_type VARCHAR(20) DEFAULT 'daily',
                priority VARCHAR(10) DEFAULT 'medium',
                tags VARCHAR(200),
                deadline VARCHAR(30),
                timer_minutes INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                completed_at DATETIME
            );
            CREATE TABLE IF NOT EXISTS setting (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                key VARCHAR(50) UNIQUE NOT NULL,
                value VARCHAR(200) NOT NULL
            );
            CREATE TABLE IF NOT EXISTS streak (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                date VARCHAR(10) NOT NULL,
                count INTEGER DEFAULT 1,
                UNIQUE(user_id, date)
            );
            CREATE TABLE IF NOT EXISTS high_score (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                game VARCHAR(50) NOT NULL,
                score INTEGER DEFAULT 0,
                achieved_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
        ");

        // Add default settings
        $defaults = [
            'sound_enabled' => 'true',
            'effects_enabled' => 'true',
            'accent_color' => '#7C3AED'
        ];
        $stmt = $pdo->prepare("INSERT OR IGNORE INTO setting (key, value) VALUES (?, ?)");
        foreach ($defaults as $k => $v) {
            $stmt->execute([$k, $v]);
        }
    } catch (PDOException $e) {
        // Log error or handle
    }
}

// Initialize database
initDB($pdo);

// Migration: Add new columns if missing
$cols = $pdo->query("PRAGMA table_info(user)")->fetchAll(PDO::FETCH_COLUMN, 1);
if (!in_array('is_admin', $cols)) {
    $pdo->exec("ALTER TABLE user ADD COLUMN is_admin INTEGER DEFAULT 0");
    // Mark the current 'admin' as admin if exists
    $pdo->exec("UPDATE user SET is_admin = 1 WHERE username = 'admin'");
}
if (!in_array('is_online', $cols)) {
    $pdo->exec("ALTER TABLE user ADD COLUMN is_online INTEGER DEFAULT 0");
}
if (!in_array('last_login_at', $cols)) {
    $pdo->exec("ALTER TABLE user ADD COLUMN last_login_at DATETIME");
}
if (!in_array('last_logout_at', $cols)) {
    $pdo->exec("ALTER TABLE user ADD COLUMN last_logout_at DATETIME");
}

// Bootstrap a default admin only when the database has no admin yet.
$admin_user = $pdo->query("SELECT * FROM user WHERE is_admin = 1 ORDER BY id ASC LIMIT 1")->fetch();
if ($admin_user) {
    $admin_id = $admin_user['id'];
} else {
    $target_username = 'Shivansh';
    $target_password = password_hash('Ishu0410', PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO user (username, password_hash, display_name, is_admin) VALUES (?, ?, ?, 1)");
    $stmt->execute([$target_username, $target_password, 'Shivansh']);
    $admin_id = (int)$pdo->lastInsertId();
}

$tables_to_migrate = [
    'task' => ['user_id'],
    'streak' => ['user_id'],
    'high_score' => ['user_id']
];

foreach ($tables_to_migrate as $table => $new_cols) {
    $t_cols = $pdo->query("PRAGMA table_info($table)")->fetchAll(PDO::FETCH_COLUMN, 1);
    foreach ($new_cols as $col) {
        if (!in_array($col, $t_cols)) {
            $pdo->exec("ALTER TABLE $table ADD COLUMN $col INTEGER");
            $pdo->exec("UPDATE $table SET $col = $admin_id WHERE $col IS NULL");
        }
    }
}
// Special case: Remove global unique on streak date if it exists
try {
    // SQLite doesn't support DROP UNIQUE easily, so we just acknowledge the new composite index in initDB
} catch (Exception $e) {}

// Get the path and request method. Support both PATH_INFO and REQUEST_URI based routing.
$path_info = $_SERVER['PATH_INFO'] ?? '';
if ($path_info === '') {
    $requestUri = $_SERVER['REQUEST_URI'] ?? '';
    $scriptName = $_SERVER['SCRIPT_NAME'] ?? '';
    $scriptPos = strpos($requestUri, $scriptName);
    if ($scriptPos !== false) {
        $path_info = substr($requestUri, $scriptPos + strlen($scriptName));
    }
    if ($path_info === false || $path_info === '') {
        $path_info = '/';
    }
    $path_info = strtok($path_info, '?');
}
$path_parts = explode('/', trim($path_info, '/'));
$request_method = $_SERVER['REQUEST_METHOD'];
$resource = isset($path_parts[0]) && $path_parts[0] !== '' ? $path_parts[0] : '';
$resource_id = isset($path_parts[1]) ? $path_parts[1] : null;

// Read POST/PUT JSON payload
$inputArray = [];
$inputContent = file_get_contents('php://input');
if ($inputContent) {
    $inputArray = json_decode($inputContent, true) ?: [];
}

try {
    // Authentication Guard
    $is_auth_resource = ($resource === 'auth');
    $is_logged_in = isset($_SESSION['user_id']);
    
    // Allow 'setup' if no users exist
    $user_count = $pdo->query("SELECT COUNT(*) FROM user")->fetchColumn();
    $is_setup_allowed = ($user_count == 0 && $resource === 'auth' && $resource_id === 'setup');

    if (!$is_auth_resource && !$is_logged_in) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }

    switch ($resource) {
        case 'auth':
            if ($resource_id === 'status' && $request_method === 'GET') {
                echo json_encode([
                    'logged_in' => $is_logged_in,
                    'user' => $is_logged_in ? [
                        'id' => $_SESSION['user_id'], 
                        'username' => $_SESSION['username'], 
                        'display_name' => $_SESSION['display_name'],
                        'is_admin' => $_SESSION['is_admin'] ?? 0
                    ] : null,
                    'is_setup_required' => ($user_count == 0)
                ]);
            } elseif ($resource_id === 'login' && $request_method === 'POST') {
                $username = $inputArray['username'] ?? '';
                $password = $inputArray['password'] ?? '';
                
                $stmt = $pdo->prepare("SELECT * FROM user WHERE username = ?");
                $stmt->execute([$username]);
                $user = $stmt->fetch();
                
                if ($user && password_verify($password, $user['password_hash'])) {
                    // 1. Concurrency Check (Limit to 5 users)
                    $online_count = $pdo->query("SELECT COUNT(*) FROM user WHERE is_online = 1")->fetchColumn();
                    if ($online_count >= 5 && $user['is_online'] == 0 && $user['is_admin'] == 0) {
                        http_response_code(403);
                        echo json_encode(['error' => 'Login limit reached (Max 5 users). Please try again later.']);
                        exit;
                    }

                    $_SESSION['user_id'] = $user['id'];
                    $_SESSION['username'] = $user['username'];
                    $_SESSION['display_name'] = $user['display_name'];
                    $_SESSION['is_admin'] = (int)$user['is_admin'];

                    // 2. Set online status
                    $stmtUpdate = $pdo->prepare("UPDATE user SET is_online = 1, last_login_at = ? WHERE id = ?");
                    $stmtUpdate->execute([utc_now_display(), $user['id']]);

                    echo json_encode(['ok' => true, 'user' => ['username' => $user['username'], 'display_name' => $user['display_name']]]);
                } else {
                    http_response_code(401);
                    echo json_encode(['error' => 'Invalid credentials']);
                }
            } elseif ($resource_id === 'logout' && $request_method === 'POST') {
                if ($is_logged_in) {
                    $stmtLogout = $pdo->prepare("UPDATE user SET is_online = 0, last_logout_at = ? WHERE id = ?");
                    $stmtLogout->execute([utc_now_display(), $_SESSION['user_id']]);
                }
                session_destroy();
                echo json_encode(['ok' => true]);
            } elseif ($resource_id === 'setup' && $request_method === 'POST') {
                if ($user_count > 0) {
                    http_response_code(403);
                    echo json_encode(['error' => 'Setup already completed']);
                    break;
                }
                
                $username = trim($inputArray['username'] ?? '');
                $password = $inputArray['password'] ?? '';
                $displayName = trim($inputArray['display_name'] ?? '') ?: 'Admin';
                
                if (empty($username) || empty($password)) {
                    http_response_code(400);
                    echo json_encode(['error' => 'Username and password required']);
                    break;
                }
                
                $hash = password_hash($password, PASSWORD_DEFAULT);
                $stmt = $pdo->prepare("INSERT INTO user (username, password_hash, display_name, is_admin) VALUES (?, ?, ?, 1)");
                $stmt->execute([$username, $hash, $displayName]);
                
                echo json_encode(['ok' => true, 'message' => 'Admin account created']);
            } elseif ($resource_id === 'update' && $request_method === 'POST') {
                if (!$is_logged_in) {
                    http_response_code(401);
                    echo json_encode(['error' => 'Unauthorized']);
                    break;
                }
                
                $currentPassword = $inputArray['current_password'] ?? '';
                $newUsername = trim($inputArray['new_username'] ?? '');
                $newPassword = $inputArray['new_password'] ?? '';
                $newDisplayName = trim($inputArray['new_display_name'] ?? '');
                
                // 1. Verify current password
                $stmt = $pdo->prepare("SELECT * FROM user WHERE id = ?");
                $stmt->execute([$_SESSION['user_id']]);
                $user = $stmt->fetch();
                
                if (!$user || !password_verify($currentPassword, $user['password_hash'])) {
                    http_response_code(401);
                    echo json_encode(['error' => 'Current password incorrect']);
                    break;
                }
                
                // 2. Prepare updates
                $updates = [];
                $params = [];
                
                if (!empty($newUsername) && $newUsername !== $user['username']) {
                    // Check if new username is taken
                    $chk = $pdo->prepare("SELECT id FROM user WHERE username = ? AND id != ?");
                    $chk->execute([$newUsername, $_SESSION['user_id']]);
                    if ($chk->fetch()) {
                        http_response_code(400);
                        echo json_encode(['error' => 'Username already taken']);
                        break;
                    }
                    $updates[] = "username = ?";
                    $params[] = $newUsername;
                    $_SESSION['username'] = $newUsername;
                }
                
                if (!empty($newPassword) && strlen($newPassword) < 6) {
                    http_response_code(400);
                    echo json_encode(['error' => 'New password must be at least 6 characters']);
                    break;
                }

                if (!empty($newPassword)) {
                    $updates[] = "password_hash = ?";
                    $params[] = password_hash($newPassword, PASSWORD_DEFAULT);
                }
                
                if (!empty($newDisplayName)) {
                    $updates[] = "display_name = ?";
                    $params[] = $newDisplayName;
                    $_SESSION['display_name'] = $newDisplayName;
                }
                
                if (!empty($updates)) {
                    $params[] = $_SESSION['user_id'];
                    $sql = "UPDATE user SET " . implode(', ', $updates) . " WHERE id = ?";
                    $stmt = $pdo->prepare($sql);
                    $stmt->execute($params);
                    echo json_encode(['ok' => true, 'message' => 'Account updated successfully']);
                } else {
                    echo json_encode(['ok' => true, 'message' => 'No changes made']);
                }
            }
            break;

        case 'admin':
            if (empty($_SESSION['is_admin'])) {
                http_response_code(403);
                echo json_encode(['error' => 'Admin access required']);
                break;
            }

            if ($resource_id === 'users') {
                if ($request_method === 'GET') {
                    if (isset($path_parts[2]) && isset($path_parts[3]) && $path_parts[3] === 'tasks') {
                        // Admin viewing a specific user's tasks
                        $target_id = $path_parts[2];
                        $stmt = $pdo->prepare("SELECT * FROM task WHERE user_id = ?");
                        $stmt->execute([$target_id]);
                        echo json_encode($stmt->fetchAll());
                        exit; // Stop further execution
                    } else {
                        // List all users
                        $stmt = $pdo->query("SELECT id, username, display_name, is_admin, is_online, last_login_at, last_logout_at, created_at FROM user ORDER BY created_at DESC");
                        echo json_encode($stmt->fetchAll());
                        exit;
                    }
                } elseif ($request_method === 'POST') {
                    $username = trim($inputArray['username'] ?? '');
                    $password = $inputArray['password'] ?? '';
                    $displayName = trim($inputArray['display_name'] ?? '') ?: $username;

                    if (empty($username) || empty($password)) {
                        http_response_code(400);
                        echo json_encode(['error' => 'Username and password required']);
                        break;
                    }

                    if (strlen($password) < 6) {
                        http_response_code(400);
                        echo json_encode(['error' => 'Password must be at least 6 characters']);
                        break;
                    }

                    $hash = password_hash($password, PASSWORD_DEFAULT);
                    try {
                        $stmt = $pdo->prepare("INSERT INTO user (username, password_hash, display_name) VALUES (?, ?, ?)");
                        $stmt->execute([$username, $hash, $displayName]);
                        echo json_encode(['ok' => true, 'id' => $pdo->lastInsertId()]);
                    } catch (Exception $e) {
                        http_response_code(400);
                        echo json_encode(['error' => 'Username already exists']);
                    }
                } elseif ($request_method === 'DELETE' && isset($path_parts[2])) {
                    $target_id = $path_parts[2];
                    
                    // Security: Don't allow deleting the admin user
                    $chk = $pdo->prepare("SELECT is_admin FROM user WHERE id = ?");
                    $chk->execute([$target_id]);
                    $user_to_delete = $chk->fetch();
                    
                    if (!$user_to_delete) {
                        http_response_code(404);
                        echo json_encode(['error' => 'User not found']);
                        break;
                    }
                    
                    if ($user_to_delete['is_admin'] == 1) {
                        http_response_code(403);
                        echo json_encode(['error' => 'Cannot delete admin account']);
                        break;
                    }

                    try {
                        $pdo->beginTransaction();
                        // 1. Delete tasks
                        $stmt = $pdo->prepare("DELETE FROM task WHERE user_id = ?");
                        $stmt->execute([$target_id]);
                        // 2. Delete streaks
                        $stmt = $pdo->prepare("DELETE FROM streak WHERE user_id = ?");
                        $stmt->execute([$target_id]);
                        // 3. Delete high scores
                        $stmt = $pdo->prepare("DELETE FROM high_score WHERE user_id = ?");
                        $stmt->execute([$target_id]);
                        // 4. Delete user
                        $stmt = $pdo->prepare("DELETE FROM user WHERE id = ?");
                        $stmt->execute([$target_id]);
                        
                        $pdo->commit();
                        echo json_encode(['ok' => true]);
                    } catch (Exception $e) {
                        if ($pdo->inTransaction()) $pdo->rollBack();
                        http_response_code(500);
                        echo json_encode(['error' => 'Deletion failed: ' . $e->getMessage()]);
                    }
                }
            }
            break;

        case 'tasks':
            if ($request_method === 'GET') {
                $stmt = $pdo->prepare("SELECT * FROM task WHERE user_id = ?");
                $stmt->execute([$_SESSION['user_id']]);
                echo json_encode($stmt->fetchAll());
            } elseif ($request_method === 'POST') {
                $title = trim($inputArray['title'] ?? '');
                if ($title === '') {
                    http_response_code(400);
                    echo json_encode(['error' => 'Task title is required']);
                    break;
                }

                $stmt = $pdo->prepare("
                    INSERT INTO task (user_id, title, description, status, list_type, priority, tags, deadline, timer_minutes, created_at)
                    VALUES (:user_id, :title, :description, :status, :list_type, :priority, :tags, :deadline, :timer_minutes, :created_at)
                ");
                $stmt->execute([
                    ':user_id' => $_SESSION['user_id'],
                    ':title' => $title,
                    ':description' => $inputArray['description'] ?? '',
                    ':status' => 'incomplete',
                    ':list_type' => $inputArray['list_type'] ?? 'daily',
                    ':priority' => $inputArray['priority'] ?? 'medium',
                    ':tags' => $inputArray['tags'] ?? '',
                    ':deadline' => $inputArray['deadline'] ?? null,
                    ':timer_minutes' => (int)($inputArray['timer_minutes'] ?? 0),
                    ':created_at' => utc_now_iso()
                ]);
                $id = $pdo->lastInsertId();
                $chk = $pdo->prepare("SELECT * FROM task WHERE id = ? AND user_id = ?");
                $chk->execute([$id, $_SESSION['user_id']]);
                http_response_code(201);
                echo json_encode($chk->fetch());
            } elseif ($request_method === 'PUT' && $resource_id) {
                // Check if task exists and belongs to user
                $chk = $pdo->prepare("SELECT * FROM task WHERE id = ? AND user_id = ?");
                $chk->execute([$resource_id, $_SESSION['user_id']]);
                $task = $chk->fetch();
                if (!$task) {
                    http_response_code(404);
                    echo json_encode(['error' => 'not found or access denied']);
                    break;
                }
                
                $fields = ['title', 'description', 'list_type', 'priority', 'tags', 'deadline', 'timer_minutes'];
                $updates = [];
                $params = [];
                foreach ($fields as $field) {
                    if (array_key_exists($field, $inputArray)) {
                        if ($field === 'title') {
                            $inputArray[$field] = trim((string)$inputArray[$field]);
                            if ($inputArray[$field] === '') {
                                http_response_code(400);
                                echo json_encode(['error' => 'Task title is required']);
                                break 2;
                            }
                        }
                        $updates[] = "$field = :$field";
                        $params[":$field"] = $inputArray[$field];
                    }
                }
                if (array_key_exists('status', $inputArray)) {
                    $updates[] = "status = :status";
                    $params[":status"] = $inputArray['status'];
                    $updates[] = "completed_at = :completed_at";
                    $params[":completed_at"] = $inputArray['status'] === 'completed' ? utc_now_iso() : null;
                }
                
                if (!empty($updates)) {
                    $params[':id'] = $resource_id;
                    $params[':user_id'] = $_SESSION['user_id'];
                    $sql = "UPDATE task SET " . implode(', ', $updates) . " WHERE id = :id AND user_id = :user_id";
                    $stmt = $pdo->prepare($sql);
                    $stmt->execute($params);
                }
                
                $chk->execute([$resource_id, $_SESSION['user_id']]);
                echo json_encode($chk->fetch());
            } elseif ($request_method === 'DELETE' && $resource_id) {
                $stmt = $pdo->prepare("UPDATE task SET status = 'deleted' WHERE id = :id AND user_id = :user_id");
                $stmt->execute([':id' => $resource_id, ':user_id' => $_SESSION['user_id']]);
                echo json_encode(['ok' => true]);
            }
            break;

        case 'settings':
            if ($request_method === 'GET') {
                $stmt = $pdo->query("SELECT key, value FROM setting");
                $out = [];
                while ($row = $stmt->fetch()) {
                    $out[$row['key']] = $row['value'];
                }
                echo json_encode($out);
            } elseif ($request_method === 'POST') {
                $stmtInsert = $pdo->prepare("INSERT INTO setting (key, value) VALUES (:key, :value)");
                $stmtUpdate = $pdo->prepare("UPDATE setting SET value = :value WHERE key = :key");
                
                foreach ($inputArray as $k => $v) {
                    $chk = $pdo->prepare("SELECT id FROM setting WHERE key = ?");
                    $chk->execute([$k]);
                    if ($chk->fetch()) {
                        $stmtUpdate->execute([':key' => $k, ':value' => (string)$v]);
                    } else {
                        $stmtInsert->execute([':key' => $k, ':value' => (string)$v]);
                    }
                }
                echo json_encode(['ok' => true]);
            }
            break;

        case 'streaks':
            if ($request_method === 'GET' && !$resource_id) {
                $stmt = $pdo->prepare("SELECT date, count FROM streak WHERE user_id = ?");
                $stmt->execute([$_SESSION['user_id']]);
                echo json_encode($stmt->fetchAll());
            } elseif ($request_method === 'POST' && $resource_id === 'update') {
                $today = rtrim($inputArray['date'] ?? date('Y-m-d'), "Z");
                if (strpos($today, 'T') !== false) {
                     $today = explode('T', $today)[0];
                }
                $chk = $pdo->prepare("SELECT id, count FROM streak WHERE date = ? AND user_id = ?");
                $chk->execute([$today, $_SESSION['user_id']]);
                $row = $chk->fetch();
                if ($row) {
                    $pdo->prepare("UPDATE streak SET count = count + 1 WHERE id = ?")->execute([$row['id']]);
                } else {
                    $pdo->prepare("INSERT INTO streak (user_id, date, count) VALUES (?, ?, 1)")->execute([$_SESSION['user_id'], $today]);
                }
                echo json_encode(['ok' => true]);
            }
            break;

        case 'scores':
            if ($request_method === 'GET') {
                $stmt = $pdo->prepare("SELECT * FROM high_score WHERE user_id = ? ORDER BY achieved_at DESC LIMIT 20");
                $stmt->execute([$_SESSION['user_id']]);
                echo json_encode($stmt->fetchAll());
            } elseif ($request_method === 'POST') {
                $stmt = $pdo->prepare("INSERT INTO high_score (user_id, game, score, achieved_at) VALUES (:user_id, :game, :score, :achieved_at)");
                $stmt->execute([
                    ':user_id' => $_SESSION['user_id'],
                    ':game' => $inputArray['game'] ?? '',
                    ':score' => (int)($inputArray['score'] ?? 0),
                    ':achieved_at' => utc_now_iso()
                ]);
                $id = $pdo->lastInsertId();
                $chk = $pdo->prepare("SELECT * FROM high_score WHERE id = ? AND user_id = ?");
                $chk->execute([$id, $_SESSION['user_id']]);
                http_response_code(201);
                echo json_encode($chk->fetch());
            }
            break;

        case 'reset':
            if ($request_method === 'POST') {
                if (empty($_SESSION['is_admin'])) {
                    http_response_code(403);
                    echo json_encode(['error' => 'Admin access required']);
                    break;
                }

                $pdo->exec("DROP TABLE IF EXISTS task");
                $pdo->exec("DROP TABLE IF EXISTS setting");
                $pdo->exec("DROP TABLE IF EXISTS streak");
                $pdo->exec("DROP TABLE IF EXISTS high_score");
                initDB($pdo);
                echo json_encode(['ok' => true]);
            }
            break;

        default:
            http_response_code(404);
            echo json_encode(['error' => 'Endpoint not found: ' . $resource]);
            break;
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['error' => $e->getMessage()]);
}
