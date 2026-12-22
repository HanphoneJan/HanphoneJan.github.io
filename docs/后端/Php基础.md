---
title: PHP 基础
description: 环境配置、变量作用域、模板混编与现代语言特性，一份快速过一遍的 PHP 笔记。
sidebar_position: 27
---

## 开发环境配置

- **Eclipse**：装 PDT（PHP Development Tools）插件，再配好可执行文件、调试器和服务器就能跑脚本。
  - 装插件走 `Help → Install New Software`，Work with 选带版本号的那条（形如 `2023-09 - https://download.eclipse.org/releases/2023-09`），必须和当前 Eclipse 版本一致，选错版本依赖解析就会失败；再勾上最后那组 `Web, XML, Java EE and OSGi Enterprise Development`（PDT 在里面，整组选上省得一个个找），装完重启。
  - **安装反复报错**先看 `Contact all update sites during install to find required software` 是否被勾上：它会顺带去连一堆早已失效的第三方站点，取消勾选只从选定的站点装，基本就不报了。国内网络下 Work with 也可以换成镜像站点。
  - 重启后 `Window → Preferences` 里出现 `PHP` 就说明插件生效。`PHP → PHP Executables` 添上 php.exe 的路径和版本；`PHP → Debug` 选调试器（装了 XDebug 才有得选）；`PHP → PHP Servers` 新建一个 Server，指向 Web 根目录和访问地址。
  - `PHP Executables` 那条要填 Name、Executable path、PHP ini file 和 Debugger 四项：ini 留空就用 php.exe 同目录那份，命令行 `php -i | findstr "Loaded Configuration"` 能看到实际加载的是哪个文件，改错地方是「配置不生效」最常见的原因。
  - Server 建好后先放一个只写 `<?php phpinfo(); ?>` 的 `test.php` 跑通，phpinfo 会同时显示 PHP 版本、ini 路径和已加载的扩展，XDebug 有没有挂上也能一眼看到。
  - 新建 PHP Project 后直接 Run 常常打不开页面，要在项目上右键 `Run As → Run Configurations` 指定刚建的那个 Server 再运行，地址由 Server 的 Base URL 加文件路径拼出来，端口不对就回 `PHP → PHP Servers` 里改。
  - 预览默认用 Eclipse 内置浏览器，`Window → Preferences → General → Web Browser` 改成外部浏览器（如 Firefox）更顺手。
- **VS Code**：指定 php 可执行文件路径、装上 PHP 扩展就能调试；Serve Project 的具体配置还没整理。

## **灵活的变量与作用域**

1. **变量标识符**  
   PHP变量以`$`符号开头（如`$var`），且支持**可变变量**：通过`$$var_name`动态改变变量名（如`$a='b'; $$a=5`等价于`$b=5`）。
   
2. **超全局变量**  
   内置`$_GET`、`$_POST`、`$_SESSION`等超全局变量，直接访问HTTP请求数据、会话和服务器信息。

3. **弱类型系统**  
   变量无需显式声明类型，根据上下文自动转换（如`"10" + 5`结果为15）。支持`settype()`和类型转换函数（如`intval()`）。

## **混合编程模式**

1. **HTML嵌入能力**  
   PHP代码可直接嵌入HTML，通过`<?php ... ?>`标记包围，实现动态内容生成（如`<p><?php echo date('Y'); ?></p>`）。

2. **面向对象与过程式并存**  
   支持面向对象（类、继承、接口、Traits）和传统过程式编程。类中可使用魔术方法（如`__construct`构造函数）和访问控制符（`public/protected/private`）。

## **独特的语法结构**

1. **数组与关联数组**  
   PHP数组支持动态扩容，键名可为数字、字符串或混合类型（如`$arr = [1, 'key' => 'value']`），并提供`array_map()`、`array_filter()`等丰富操作函数。

2. **错误抑制符`@`**  
   在表达式前添加`@`可抑制错误提示（如`@file_get_contents('nonexist.txt')`）。

3. **字符串处理语法**  
   • 双引号字符串解析变量（如`"Hello $name"`）；
   • 使用`.`连接字符串（而非`+`）；
   • 支持heredoc语法定义多行文本块。

## **Web开发集成特性**

1. **数据库操作接口**  
   提供原生MySQLi扩展和PDO（PHP Data Objects）抽象层，支持预处理语句防止SQL注入（如`$stmt = $pdo->prepare("SELECT * FROM users WHERE id=?");`）。

2. **HTTP协议交互**  
   通过`header()`函数操作HTTP头（如重定向`header('Location: /login.php')`），`session_start()`管理会话。

## **现代语言增强**

1. **命名空间（Namespace）**  
   避免类名冲突，支持`namespace App\Model;`定义命名空间，结合`use`导入类。

2. **匿名函数与闭包**  
   支持`function() use ($var) { ... }`语法创建闭包，常用于回调函数（如`array_map(function($x) { return $x*2; }, $arr)`）。

3. **类型声明与返回值类型**  
   PHP7+支持参数类型提示和返回类型声明（如`function sum(int $a, int $b): int { ... }`）。

## 常用框架、工具

### **主流PHP框架**

1. **全栈框架**  
   • **Laravel**  
     以优雅语法和高效开发著称，集成Eloquent ORM（对象关系映射）、Blade模板引擎和Artisan命令行工具。适合构建复杂Web应用，提供路由、中间件、队列系统等企业级功能。
   • **Symfony**  
     组件化架构，提供可插拔的模块（如路由、表单组件、安全系统），适合高度定制化的企业级项目。
   • **Zend Framework**  
     企业级框架，强调安全性和可扩展性，适合金融、政府等对安全性要求高的场景。

2. **轻量级/微框架**  
   • **Slim**  
     微型框架，专注于API开发，支持中间件和路由，适合快速构建RESTful服务。
   • **Lumen**  
     Laravel的轻量子框架，优化性能，专为微服务和高并发API设计。

3. **高性能框架**  
   • **Phalcon**  
     以C语言扩展实现，性能接近原生C，适合高吞吐量场景（如实时数据处理）。
   • **Yii**  
     基于组件的高性能框架，内置缓存、安全验证和Gii代码生成器，适合大型应用开发。

### **核心工具库**

1. **数据库操作**  
   • **PDO**  
     数据库抽象层，支持MySQL、PostgreSQL等，通过预处理语句防止SQL注入。
   • **Doctrine ORM**  
     对象关系映射库，支持复杂查询和事务管理，常用于Symfony生态。

2. **HTTP与API开发**  
   • **Guzzle**  
     HTTP客户端库，简化REST API请求和响应处理，支持异步调用。
   • **Swagger-PHP**  
     API文档生成工具，自动生成OpenAPI规范文档。

3. **测试与调试**  
   • **PHPUnit**  
     单元测试框架，支持断言、覆盖率分析和Mock对象，保障代码质量。
   • **Faker**  
     生成伪数据（如姓名、邮箱），用于填充测试数据库或模拟用户输入。

4. **依赖管理与包**  
   • **Composer**  
     包管理工具，通过`composer.json`管理第三方库，支持自动加载（PSR-4标准）。
   • **Packagist**  
     PHP包仓库，提供超过30万个开源库的集中托管。

5. **文件与数据处理**  
   • **PHPExcel/TCPDF**  
     读写Excel文件（PHPExcel）或生成PDF文档（TCPDF），适用于报表导出。
   • **Carbon**  
     日期时间处理库，提供人性化接口（如`addDays()`、`diffForHumans()`）。
