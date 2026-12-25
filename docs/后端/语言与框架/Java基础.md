---
title: Java 基础
description: 从类型、字符串、面向对象、泛型、集合、异常到 Lambda/Stream、日期时间、IO、注解反射与线程 API；按 Java 8/17/21/25 标注版本差异，附高频陷阱与自测。
sidebar_position: 1
---

# Java 基础

> 这是 Java 语言本身的主线：类型与对象、继承与接口、泛型与集合、异常与资源、函数式写法、日期时间、IO、注解反射，以及语言层的线程 API。JVM 内存与垃圾回收（Garbage Collection，GC）、集合底层结构、字节码和类加载、JDBC 与 Spring 不在这里重复，正文会链到对应的专题文档。

本文代码以 **JDK 21** 为验证基线，特性出现的位置标注最低版本；Java 25 的新语法单独标出。涉及版本演进的部分以 JEP 定稿状态为准，预览特性会在文中写明。

## 1. 版本、运行环境与程序结构

### 1.1 JDK、JRE 与 JVM

| 名称 | 包含什么 | 作用 |
|---|---|---|
| JVM | 字节码解释器、JIT、GC、运行时 | 执行 `.class` 字节码 |
| JRE | JVM + 核心类库 | 运行 Java 程序；现代 JDK 不再单独分发完整 JRE |
| JDK | JRE + `javac`、`javap`、`jcmd` 等工具 | 开发、编译、诊断 |

源码先由 `javac` 编译为字节码，再由 JVM 执行；JVM 在运行期把热点方法交给 JIT 编译成机器码，这部分细节见 [Java 与编译原理](../../Java与计算机基础/编译原理.md)。

当前主要的长期支持版本：

| 版本 | 发布时间 | 定位 |
|---|---|---|
| Java 8 | 2014 | 大量存量项目的基线，Lambda、Stream、`java.time` 从这里开始 |
| Java 11 | 2018 | 第一个按新节奏发布的 LTS，`HttpClient`、`var` 已经在列 |
| Java 17 | 2021 | `record`、密封类、模式匹配 `instanceof`、文本块 |
| Java 21 | 2023 | 模式匹配 `switch`、记录模式、虚拟线程、顺序集合 |
| Java 25 | 2025 | 当前 LTS：紧凑源文件、模块导入、灵活构造器体、Scoped Value 转正 |

如果项目还在 8 或 11，并不意味着不能用后面的写法，而是要在团队内明确基线；预览特性不要直接上生产。

### 1.2 从源码到运行

```java
public class Hello {
    public static void main(String[] args) {
        System.out.println("Hello, Java");
    }
}
```

```bash
javac Hello.java     # 生成 Hello.class
java Hello           # 运行；注意是类名，不是 Hello.class
java Hello.java      # Java 11+：单文件源码模式，直接编译并运行
```

- 一个 `.java` 文件里最多有一个 `public` 顶层类，文件名必须和它同名。
- 包声明写在文件第一行（注释除外），目录结构与包名对应。
- `main` 方法在 Java 21 之前必须是 `public static void main(String[] args)`；Java 21 开始有预览版的简化写法，Java 25 转正，见「Java 8 / 11 / 17 / 21 / 25 特性地图」。
- 类路径用 `-cp` 指定依赖和类文件位置；模块化项目用 `module-info.java` 和模块路径。

### 1.3 包、导入与模块

```java
package com.example.order;

import java.util.List;
import java.util.Objects;

public class OrderService {
    // ...
}
```

- 同包类不需要导入；`java.lang` 下的类自动导入。
- 静态导入用于常量或工具方法：`import static java.lang.Math.max;`，不要用它把可读性弄差。
- Java 9 引入模块系统（JPMS）：`module-info.java` 声明模块名、依赖和导出的包。

```java
module com.example.order {
    requires java.sql;
    exports com.example.order.api;
}
```

日常业务项目大多仍以 classpath 为主，但依赖 JDK 内部类时，模块的强封装会影响反射和 `--add-opens`，遇到 `InaccessibleObjectException` 要知道是模块边界而不是反射 API 写错了。

## 2. 数据类型、变量与运算

### 2.1 基本类型

| 类型 | 字节数 | 范围 | 默认值 | 包装类 |
|---|---:|---|---|---|
| `byte` | 1 | -128 到 127 | `0` | `Byte` |
| `short` | 2 | -32768 到 32767 | `0` | `Short` |
| `int` | 4 | -2³¹ 到 2³¹-1 | `0` | `Integer` |
| `long` | 8 | -2⁶³ 到 2⁶³-1 | `0L` | `Long` |
| `float` | 4 | 约 ±3.4×10³⁸，约 7 位有效数字 | `0.0f` | `Float` |
| `double` | 8 | 约 ±1.8×10³⁰⁸，约 15 位有效数字 | `0.0d` | `Double` |
| `char` | 2 | 0 到 65535（UTF-16 代码单元） | `'\u0000'` | `Character` |
| `boolean` | 未规定 | `true` / `false` | `false` | `Boolean` |

`boolean` 在 JVM 里通常占一个槽位，但规范没有规定它一定是 1 字节，不要拿它做二进制协议布局。

字段有默认值，**局部变量没有默认值**，使用前必须显式初始化：

```java
class User {
    int age;                  // 默认 0
}

void demo() {
    int count;
    // System.out.println(count);  // 编译错误：变量未初始化
    count = 1;
}
```

### 2.2 字面量与类型推断

```java
int decimal = 1_000_000;
int hex = 0xFF;
int binary = 0b1010;
long big = 3_000_000_000L;
float f = 1.5f;           // 小数默认是 double，float 必须带 f 后缀
double d = 1e-9;
char c = '中';
String s = "文本";
```

`var` 是 Java 10 的局部变量类型推断，只负责推断，不改变 Java 的静态类型性质：

```java
var list = new ArrayList<String>();   // 推断为 ArrayList<String>
var sum = 0;

for (var item : list) {
    System.out.println(item);
}
```

不能使用 `var` 的地方和边界：

- 字段、方法参数、返回类型不能写 `var`；
- `var x = null;` 无法推断，编译错误；
- 没有目标类型的 Lambda、`var x = () -> {}` 不行；
- 数组初始化 `var arr = {1, 2};` 不行，要写 `var arr = new int[]{1, 2};`；
- `var` 推断出来的是右侧表达式的静态类型；不要为了少打几个字把它当作动态类型。

### 2.3 整数溢出与整除

整数溢出不会抛异常，而会按补码回绕：

```java
int max = Integer.MAX_VALUE;
System.out.println(max + 1);   // -2147483648：溢出回绕

// System.out.println(Math.addExact(max, 1)); // 抛 ArithmeticException
```

需要严格检查金额、计数、分页总数等计算时用 `Math.addExact`、`subtractExact`、`multiplyExact`，或在运算前做范围检查。

整除向零截断，负数取模结果符号跟被除数一致：

```java
System.out.println(7 / 2);      // 2
System.out.println(-7 % 3);     // -1，不是 2
System.out.println(Math.floorMod(-7, 3)); // 2，需要非负余数时用 floorMod
```

### 2.4 类型提升与强制转换

- `byte`、`short`、`char` 参与算术运算时会先提升为 `int`；
- 有一边是 `long` 就提升为 `long`，有 `float` 就提升为 `float`，有 `double` 就提升为 `double`；
- 窄化转换（`long` 到 `int`、`double` 到 `int`）可能丢精度，需要显式强转；
- 复合赋值自带隐式强转：`short s = 1; s += 1;` 能编译，`s = s + 1;` 不能。

```java
byte b = 127;
b++;              // -128，溢出
int i = (int) 3.9; // 3，向零截断
```

### 2.5 浮点数与 `BigDecimal`

二进制浮点不能精确表示大多数十进制小数：

```java
double a = 0.1 + 0.2;
double b = 0.3;
System.out.println(a == b);              // false
System.out.println(a);                   // 0.30000000000000004
System.out.println(Math.abs(a - b) < 1e-9); // true，比较用容差
```

涉及金额、税率、账单的精确十进制计算用 `BigDecimal`，并且**用字符串构造**：

```java
BigDecimal x = new BigDecimal("0.1");
BigDecimal y = new BigDecimal("0.2");
System.out.println(x.add(y));                      // 0.3
// new BigDecimal(0.1) 会把二进制的 0.10000000000000000555... 原样带进来
System.out.println(new BigDecimal("2.0").equals(new BigDecimal("2.00")));    // false
System.out.println(new BigDecimal("2.0").compareTo(new BigDecimal("2.00"))); // 0，按数值比较
```

`BigDecimal` 除不尽又没指定精度会抛 `ArithmeticException`，必须给 scale 和舍入模式：

```java
BigDecimal result = new BigDecimal("1").divide(new BigDecimal("3"), 2, RoundingMode.HALF_UP);
System.out.println(result); // 0.33
```

`double` 的特殊值也要知道：`NaN == NaN` 是 `false`，`0.0 == -0.0` 是 `true`，但 `Double.equals` 对两者的行为不同。NaN 用 `Double.isNaN()` 判断。

### 2.6 包装类、自动装箱与缓存

包装类让基本类型能放进集合、泛型或对象 API，但自动装箱会引入空指针和身份比较问题：

```java
Integer a = 127;
Integer b = 127;
Integer c = 128;
Integer d = 128;
System.out.println(a == b);        // true：命中 Integer.valueOf 的 -128..127 缓存
System.out.println(c == d);        // false：超出缓存，是两个对象
System.out.println(c.equals(d));   // true
System.out.println(Objects.equals(1, 1L)); // false：Integer 和 Long 类型不同
```

- `Integer.valueOf` 缓存 `-128` 到 `127`（上限可用 `-XX:AutoBoxCacheMax` 调整，属于实现行为，不要依赖超范围缓存）；
- `new Integer(1)` 永远创建新对象；已弃用，用 `valueOf` 或直接写整数；
- 包装类拆箱时值为 `null` 会抛 `NullPointerException`：

```java
Integer count = null;
// int n = count;        // NPE
```

- 包装类比较一律用 `equals`；需要数值比较时先拆箱成基本类型；
- 循环中频繁装箱会增加 GC 压力，能使用 `IntStream` 或原始类型的场景就不要用 `List<Integer>` 硬撑。

## 3. 字符串与文本

### 3.1 `String` 不可变与常量池

`String` 的字符数据不可修改，字符串拼接、替换等操作返回新对象。源码里的字面量会进入字符串常量池：

```java
String a = "abc";
String b = "abc";
String c = new String("abc");
String d = a + "";          // 运行期拼接，产生新对象
System.out.println(a == b);        // true：同一个常量
System.out.println(a == c);        // false：new 出来的新对象
System.out.println(a == d);        // false
System.out.println(a.equals(c));   // true：比较内容
System.out.println(a == c.intern()); // true：intern 返回常量池中的引用
```

**比较字符串永远用 `equals` 或 `Objects.equals`，不要用 `==`。** `intern()` 会带来额外的驻留和性能成本，除非明确在做大量重复字符串的内存优化，否则不要用。

### 3.2 拼接、`StringBuilder` 与性能

- 编译期可以确定的 `"a" + "bc"` 会被直接合并成一个常量；
- Java 9 以后运行期字符串拼接走 `invokedynamic`（`StringConcatFactory`），`javac` 不再把每个 `+` 都翻译成 `StringBuilder`，但**循环里的拼接仍然会不断产生新对象**，这时要手动用 `StringBuilder`；
- `StringBuffer` 的每个方法都有同步，单线程拼接也优先用 `StringBuilder`；
- `StringBuilder` 和 `StringBuffer` 没有重写 `equals`，`==` 和默认的 `equals` 仍然是身份比较，要比较内容先 `toString()`。

```java
StringBuilder sb = new StringBuilder(64);
for (int i = 0; i < 10; i++) {
    sb.append(i).append(',');
}
System.out.println(sb); // 0,1,2,3,4,5,6,7,8,9,
```

拼接少量固定片段、日志参数化（`log.info("id={}", id)`）也不需要自己造 `StringBuilder`。

### 3.3 文本块（Java 15+）

多行 SQL、JSON、模板文本用文本块可读性更好：

```java
String json = """
        {
          "name": "alice",
          "age": 18
        }
        """;
```

- 开头的 `"""` 后必须换行；
- 公共缩进会被去掉，保留相对缩进；
- 引号不需要转义，`\` 结尾可以把下一行接到当前行，`\s` 用来保留行尾空格；
- 文本块仍是 `java.lang.String`，不是新类型。

### 3.4 字符串常用操作

按版本记住常用的新增方法：

| 方法 | 最低版本 | 用途 |
|---|---|---|
| `isBlank()` / `strip()` / `repeat(n)` / `lines()` | 11 | 判断空白、去除 Unicode 空白、重复、按行切分 |
| `indent(n)` / `transform(fn)` | 12 | 调整行缩进、链式转换 |
| `formatted(args...)` | 15 | 等价于 `String.format(this, args)` |
| `stripIndent()` / `translateEscapes()` | 15 | 文本块辅助 |

```java
System.out.println("  hi  ".strip());            // "hi"
System.out.println("ab".repeat(3));               // ababab
System.out.println("a\nb\nc".lines().count());    // 3
System.out.println("id=%d, name=%s".formatted(7, "bob"));
```

注意 `trim()` 只处理码点小于等于 U+0020 的空白，`strip()` 按 Unicode 空白判断，用户输入清理一般用 `strip()`。

### 3.5 字符编码与乱码

`String` 内部使用 UTF-16 代码单元序列，读写文件、网络、数据库时才需要编码成字节：

```java
byte[] bytes = "中文".getBytes(StandardCharsets.UTF_8);
String text = new String(bytes, StandardCharsets.UTF_8);
```

- 不传字符集的 `new String(bytes)`、`getBytes()`、`FileReader`、`InputStreamReader` 会使用平台默认字符集，Linux 和 Windows 上可能不同；
- 凡是字节与字符转换的地方都显式传 `StandardCharsets.UTF_8`（或协议要求的字符集）；
- 乱码通常不是“编码错了再改回来”能解决的，先确认源头字节的编码，再用同一编码解码；
- Java 的 `char` 是 UTF-16 代码单元，中文和 emoji 可能占用两个 `char`：`"😀".length()` 是 2，按码点遍历用 `codePoints()`。

### 3.6 格式化与正则的常见坑

```java
System.out.println(String.format(Locale.ROOT, "%.2f", 12.5));  // 12.50
// 某些 Locale 下 %.2f 会输出 12,50；机器可读的格式固定 Locale.ROOT
```

- `String.format` 默认使用系统 Locale，日志/协议/金额格式要明确 Locale；
- `String.split` 的参数是正则，切 `.`、`|`、`*` 等元字符要转义或用 `Pattern.quote`；
- `"a,b,,".split(",")` 默认会丢掉末尾空串，需要保留时传 `-1`；
- `String.matches` 每次调用都会重新编译正则，循环里先 `Pattern.compile` 复用。

```java
System.out.println("a.b".split("\\.").length);              // 2
System.out.println("a.b".split(Pattern.quote(".")).length); // 2，推荐
System.out.println("a,b,,".split(",").length);              // 2
System.out.println("a,b,,".split(",", -1).length);          // 4
```

## 4. 类、对象与初始化

### 4.1 类的基本组成

```java
public class Account {
    private static int nextId = 1;   // 静态字段：所有实例共享
    private final long id;           // 实例字段：每个对象一份
    private String name;

    static {                         // 静态初始化块：类初始化时执行一次
        System.out.println("Account class initialized");
    }

    {                                // 实例初始化块：每次 new 都执行
        // 可以在这里做所有构造器共用的初始化
    }

    public Account(String name) {
        this(name, nextId++);        // 调用本类其他构造器，必须是第一条语句
    }

    public Account(String name, long id) {
        this.name = name;
        this.id = id;
    }

    public long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = Objects.requireNonNull(name, "name");
    }
}
```

### 4.2 构造器、`this` 与 `super`

- 构造器名称与类名相同，没有返回类型，连 `void` 也不能写；可以被重载，但不能被重写。
- 一个类没有写任何构造器时，编译器补一个无参构造器；一旦写了有参构造器，无参构造器不会自动生成。
- `this(...)` 和 `super(...)` 只能出现在构造器第一条语句，不能同时出现在同一个构造器里。
- 子类构造器一定会调用父类构造器：显式写 `super(...)`，或由编译器插入 `super()`。父类没有无参构造器时，子类必须显式调用可用的父类构造器。
- 构造器里不要调用可被重写的方法：此时子类字段还没初始化，容易读到默认值或 `null`。

### 4.3 访问修饰符

| 修饰符 | 同一个类 | 同一个包 | 不同包的子类 | 任何地方 |
|---|---|---|---|---|
| `private` | 是 | 否 | 否 | 否 |
| 默认（package-private） | 是 | 是 | 否 | 否 |
| `protected` | 是 | 是 | 是（受继承规则限制） | 否 |
| `public` | 是 | 是 | 是 | 是 |

`protected` 的跨包子类访问有个容易忽略的限制：子类可以通过**自己的实例**访问父类的 `protected` 成员，不能通过另一个父类引用的实例访问。工程上很少用 `protected`，类设计优先用组合和 `private`，不要把字段开成 `public`。

### 4.4 `static` 与 `final`

- `static` 成员属于类，不属于某个对象；静态方法不能访问实例成员，也不能使用 `this`/`super`；
- 静态方法可以被继承和隐藏，不能被重写；通过对象调用静态方法只是语法允许，IDE 会警告，应该用 `类名.方法()`；
- `final` 修饰变量表示不能再次赋值，修饰引用**不会**让对象内容不可变；修饰方法表示不能重写；修饰类表示不能继承；
- 编译期常量要求 `static final` 且初始化表达式是编译期常量，编译器会把值内联到使用处；修改常量后依赖模块可能需要重新编译。

```java
final List<String> names = new ArrayList<>();
names.add("alice");   // 可以修改对象内容
// names = new ArrayList<>(); // 编译错误：引用不能重新赋值
```

### 4.5 初始化顺序

类第一次被主动使用时初始化一次；创建对象时先完成父类初始化，再执行子类初始化，最后才执行构造器体。

```java
class Parent {
    static int s = init("Parent static field");
    static { init("Parent static block"); }
    int i = init("Parent instance field");
    { init("Parent instance block"); }
    Parent() { System.out.println("Parent constructor"); }

    static int init(String s) {
        System.out.println(s);
        return 1;
    }
}

class Child extends Parent {
    static int s = init("Child static field");
    static { init("Child static block"); }
    int i = init("Child instance field");
    { init("Child instance block"); }
    Child() { System.out.println("Child constructor"); }
}

new Child();
```

输出顺序：

```text
Parent static field
Parent static block
Child static field
Child static block
Parent instance field
Parent instance block
Parent constructor
Child instance field
Child instance block
Child constructor
```

记住三条：父类先于子类、静态先于实例、实例初始化块先于构造器体；`super()` 执行完父类构造器之后，才轮到子类的实例字段初始化。

### 4.6 嵌套类与匿名类

- **静态嵌套类**：`static class Node`，不持有外部类实例引用，可以独立创建，优先使用；
- **非静态内部类**：`class IteratorImpl`，每个实例隐式持有外部类实例，能访问外部类实例字段，代价是多余引用和生命周期牵连；
- **局部类**：定义在方法内，作用域有限；
- **匿名类**：实现接口或继承类的同时创建对象，函数式接口在 Java 8 之后通常直接用 Lambda 替代。

```java
interface ClickHandler {
    void click();
}

ClickHandler handler = new ClickHandler() {
    @Override
    public void click() {
        System.out.println("clicked");
    }
};
```

匿名类会捕获外部局部变量并要求它们 effectively final；它和 Lambda 的区别是 Lambda 没有自己的 `this`，也没有独立类文件。

### 4.7 枚举、`record` 与密封类

**枚举**是天然单例，适合状态、类型、选项；比较用 `==`，不要拿 `ordinal()` 做持久化存储：

```java
enum OrderStatus {
    CREATED, PAID, SHIPPED, CANCELLED;

    boolean canCancel() {
        return this == CREATED || this == PAID;
    }
}
```

**`record`（Java 16+）**用于不可变数据载体，自动生成构造器、访问器、`equals`、`hashCode`、`toString`：

```java
record Money(String currency, BigDecimal amount) {
    Money {
        Objects.requireNonNull(currency, "currency");
        Objects.requireNonNull(amount, "amount");
        if (amount.signum() < 0) {
            throw new IllegalArgumentException("amount must not be negative");
        }
    }
}
```

`record` 的限制：不能继承类（隐式继承 `Record`），不能再声明实例字段，组件是 `final` 的；但组件如果是数组或可变对象，`equals` 仍按字段类型的 `equals` 比较，数组组件不会做内容比较，需要自己重写 `equals`/`hashCode`。

**密封类（Java 17+）**限定哪些类可以继承：

```java
sealed interface Shape permits Circle, Rectangle {}

final class Circle implements Shape {}
non-sealed class Rectangle implements Shape {}
```

被 `permits` 列出的子类必须是 `final`、`sealed` 或 `non-sealed` 之一；同一模块（未命名模块下是同一包）可以省略 `permits`，编译器按同文件/同包的子类推断。密封类配合 `switch` 模式匹配可以让穷尽性检查生效，详见「`switch` 表达式与模式匹配」。

### 4.8 `Object` 的常用方法

所有类都直接或间接继承 `java.lang.Object`，下面这些方法经常在面试和排障里出现：

| 方法 | 作用 |
|---|---|
| `toString()` | 默认输出「类名@十六进制哈希」，日志、调试和字符串拼接依赖它；重写时不要输出密码、令牌等敏感字段 |
| `equals(Object)` / `hashCode()` | 默认按身份比较；作为 Map key、Set 元素或需要值相等时必须成对重写，见「相等性、哈希与比较」 |
| `getClass()` | 返回运行时 `Class` 对象，不能被重写；一般通过它做反射或精确类型判断 |
| `clone()` | 默认浅拷贝，要求实现 `Cloneable`；多数场景用拷贝构造器或不可变对象替代，见「拷贝：引用、浅拷贝与深拷贝」 |
| `wait()` / `notify()` / `notifyAll()` | 线程等待唤醒，必须在持有对象监视器的 `synchronized` 块内调用，见「`synchronized`、`wait`/`notify` 与 `volatile`」 |
| `finalize()` | 已弃用并标记为待移除，不要依赖它释放资源；用 try-with-resources、`AutoCloseable` 或 `Cleaner` |

## 5. 继承、接口与多态

### 5.1 继承与组合

Java 的类只能单继承，接口可以多实现；所有类都直接或间接继承 `java.lang.Object`。继承表达“is-a”，组合表达“has-a”：

```java
class Engine {
    void start() { System.out.println("engine start"); }
}

class Car {
    private final Engine engine = new Engine();   // 组合：Car has-a Engine

    void start() {
        engine.start();
    }
}
```

优先组合而不是继承：继承会暴露父类的所有可修改行为，父类变化会破坏子类；组合把依赖放在内部，更容易替换和测试。确实需要模板方法、类型层次或框架约定的 `is-a` 关系时再继承。

### 5.2 重载与重写

| 对比 | 重载 overload | 重写 override |
|---|---|---|
| 位置 | 同一个类或父子类都可以 | 子类与父类/接口之间 |
| 签名要求 | 方法名相同，参数列表不同 | 方法名和参数列表相同 |
| 返回类型 | 不参与判定 | 必须兼容，允许协变返回类型（子类返回更具体的类型） |
| 绑定时机 | 编译期，按静态类型选最匹配的方法 | 运行期，按实际对象类型动态分派 |
| 访问权限 | 无限制 | 不能比父类更严格 |
| 受检异常 | 无限制 | 不能比父类更宽泛 |
| 限制 | 与返回类型无关 | `static`、`private`、`final` 方法、构造器不能被重写 |

```java
class Animal {
    void speak() { System.out.println("animal"); }
}

class Dog extends Animal {
    @Override
    void speak() { System.out.println("dog"); }
}

Animal a = new Dog();
a.speak(); // dog：运行期动态分派
```

字段和静态方法不参与动态分派：`Parent p = new Child(); p.field` 取到的是父类声明的字段，子类同名字段只是隐藏；因此不要靠重名出字段来“多态”。

重载选择看静态类型，也看适用顺序：编译器先找无需装箱的匹配，再考虑装箱/拆箱和变长参数。比如 `f(long)` 与 `f(Integer)` 都可用时，`f(1)` 优先选 `f(long)`（基本类型拓宽优先于装箱）；遇到 `null` 或歧义重载时，最好让方法命名或参数类型更明确。

### 5.3 向上转型、向下转型与 `instanceof`

```java
Animal a = new Dog();             // 向上转型，永远安全
// Dog d = (Dog) a;                // 向下转型需要先确认实际类型
if (a instanceof Dog d) {         // Java 16+：模式匹配
    d.speak();
}
```

`instanceof` 对 `null` 返回 `false`，不会抛空指针；模式变量只在条件为真的分支和作用域内可见。向下强转失败会抛 `ClassCastException`，优先使用 `instanceof` 模式匹配，而不是先强转再 catch。

### 5.4 `switch` 表达式与模式匹配

传统 `switch` 会穿透，忘记 `break` 是常见 bug；箭头语法和 `switch` 表达式不会穿透：

```java
String level = switch (score / 10) {
    case 10, 9 -> "A";
    case 8 -> "B";
    case 7 -> "C";
    default -> {
        String fallback = "D";
        yield fallback;          // 块内产出值用 yield
    }
};
```

Java 21 的模式匹配 `switch` 支持类型模式、守卫条件、`null` 分支，并检查密封类型的穷尽性：

```java
sealed interface Shape permits Circle, Rectangle {}
record Circle(double radius) implements Shape {}
record Rectangle(double width, double height) implements Shape {}

static double area(Shape shape) {
    return switch (shape) {
        case Circle(double r) -> Math.PI * r * r;
        case Rectangle(double w, double h) -> w * h;
    };
}
```

- `case Circle(double r)` 是记录模式（Java 21 转正），可以继续嵌套；
- 类型模式不能和已覆盖的子类型重复，否则编译报错；
- 守卫写 `case String s when !s.isBlank() -> ...`；
- 对普通类，`switch` 需要 `default`；对密封类型可以穷尽所有 `permits` 分支，编译器会检查漏项；
- `switch` 的 `case null` 可以匹配空值；没有 `case null` 时，空值会抛 `NullPointerException`。

### 5.5 抽象类与接口

| 对比 | 抽象类 | 接口 |
|---|---|---|
| 声明 | `abstract class` | `interface` |
| 继承 | 只能 `extends` 一个 | 可以 `implements` 多个 |
| 状态 | 可以有实例字段和构造器 | 字段默认 `public static final`；不能有实例字段和构造器 |
| 方法 | 抽象方法 + 普通方法 | 抽象方法 + `default`/`static`（8+）+ `private`（9+） |
| 设计用途 | 复用实现、模板方法 | 定义能力契约、解耦依赖 |

接口的 `default` 方法让接口可以在不破坏已有实现类的情况下扩展新行为；冲突时按规则处理：父类中已实现的方法优先于接口默认方法，更具体的接口优先于父接口，无法决定时编译错误，需要显式重写并调用 `Interface.super.method()`。

抽象类侧重复用，接口侧约束能力；Spring 里面向接口注入、测试时替换实现，都是接口解耦的典型用法。`Iterator`、`List`、`Runnable` 这类标准库接口也遵循同一设计。

Java 21 之后 `sealed interface` 与 `record`、`switch` 组合可以写出类型安全的代数数据类型，常见于结果对象、消息、AST 节点等分支有限的场景。

## 6. 相等性、哈希与比较

### 6.1 `==` 到底比较什么

| 操作数 | `==` 的含义 |
|---|---|
| 两个基本类型 | 数值相等，会做数值提升（`1 == 1.0` 为 `true`） |
| 两个引用 | 是否指向同一个对象 |
| 基本类型与包装类 | 包装类自动拆箱后按数值比较；包装类为 `null` 时抛 NPE |
| 枚举 | 比较是否为同一个枚举常量，天然适合用 `==` |

```java
Integer a = 1;
int b = 1;
System.out.println(a == b);  // true：a 拆箱
Integer c = null;
// System.out.println(c == 1); // NullPointerException
```

### 6.2 `equals` 的契约与重写

`Object.equals` 的默认实现是 `==`，即身份比较；`String`、包装类、集合、`record` 重写了它，改为内容比较。自己的类不重写就仍然是身份比较。

重写 `equals` 时遵守契约：

- 自反：`x.equals(x)` 为 `true`；
- 对称：`x.equals(y)` 与 `y.equals(x)` 一致；
- 传递：`x.equals(y)`、`y.equals(z)` 则 `x.equals(z)`；
- 一致性：只要参与比较的字段没变，多次调用结果一致；
- `x.equals(null)` 必须为 `false`，不能抛 NPE。

```java
@Override
public boolean equals(Object o) {
    if (this == o) return true;
    if (o == null || getClass() != o.getClass()) return false;
    User user = (User) o;
    return id == user.id && Objects.equals(name, user.name);
}
```

- 参数必须是 `Object`，写成 `equals(User other)` 是重载，集合永远不会调用它；加 `@Override` 让编译器检查。
- `getClass()` 与 `instanceof` 二选一：`getClass()` 更严格，不允许子类与父类相等，避免破坏对称性；`instanceof` 允许子类比较，但需要仔细处理继承层次。
- 先判 `this == o`，再判 `null` 和类型，最后比较字段；`Objects.equals(a, b)` 是空安全写法。

### 6.3 重写 `equals` 必须同时重写 `hashCode`

契约是：两个对象 `equals` 为 `true`，`hashCode` 必须相同；不相等对象的哈希值可以相同（哈希冲突），也可以不同。

`HashMap`/`HashSet` 先用 `hashCode` 定位桶，再用 `equals` 确认；只重写 `equals` 会让“相等”的对象落到不同桶，查不到已经放进去的值。

```java
@Override
public int hashCode() {
    return Objects.hash(id, name);
}
```

注意事项：

- 参与 `equals` 的字段必须参与 `hashCode`；
- 对象放进 `HashMap`/`HashSet` 之后不要修改参与哈希的字段，否则它可能“消失”；
- `record` 自动生成 `equals`/`hashCode`，但组件是数组时仍按引用比较，需要自己处理；
- `TreeMap`/`TreeSet` 使用 `compareTo`（或构造器传入的 `Comparator`），与 `equals` 不一致时可能出现“不相等却被当成同一个 key”；
- 数组不重写 `equals`，内容比较用 `Arrays.equals` / `Arrays.deepEquals`，需要作为 Map key 时改用 `List` 或包装类型；
- `BigDecimal` 的 `equals` 连 scale 一起比，`2.0` 与 `2.00` 不相等；比值用 `compareTo(...) == 0`；
- 浮点数比较用容差，`Double.NaN`、`-0.0` 按「浮点数与 `BigDecimal`」一节的规则处理。

### 6.4 `Comparable`、`Comparator` 与排序

自然顺序实现 `Comparable<T>`；临时排序或多种排序规则用 `Comparator`：

```java
record User(long id, String name, int age) implements Comparable<User> {
    @Override
    public int compareTo(User other) {
        return Long.compare(this.id, other.id);
    }
}

List<User> users = new ArrayList<>();
users.sort(Comparator.comparingInt(User::age)
        .reversed()
        .thenComparing(User::name));
users.sort(Comparator.nullsFirst(Comparator.comparing(User::name)));
```

- 不要用 `(a, b) -> a.age - b.age`，整数相减可能溢出，用 `Integer.compare`/`Comparator.comparingInt`；
- 排序字段可能为 `null` 时用 `Comparator.nullsFirst` / `nullsLast`；
- `Comparable` 和 `Comparator` 的排序关系最好与 `equals` 一致，尤其作为 `TreeMap`/`TreeSet` 的 key 或去重依据时；
- 中文字符串排序不是拼音顺序，按业务需要指定 `Collator` 或提前标准化排序键。

### 6.5 拷贝：引用、浅拷贝与深拷贝

- **引用拷贝**：只是多了一个引用指向同一个对象；
- **浅拷贝**：新对象，但内部引用字段仍指向原对象；
- **深拷贝**：内部可变对象也全部新建，两个对象独立。

`Object.clone` 默认是浅拷贝，还要实现 `Cloneable`，否则抛 `CloneNotSupportedException`；现代 Java 更推荐拷贝构造器或静态工厂：

```java
record Tag(String name) {}

final class Order {
    private final List<Tag> tags;

    Order(List<Tag> tags) {
        this.tags = List.copyOf(tags);   // 拷贝出一份不可变列表
    }

    List<Tag> tags() {
        return tags;                      // 已经是不可变，可安全返回
    }
}
```

不可变对象和不可变集合是最省心的“深拷贝”方式；`List.copyOf` 会拒绝 `null` 元素，且得到的是快照，不是原列表的视图。

## 7. 泛型

### 7.1 泛型类、接口与方法

```java
class Box<T> {
    private T value;

    void set(T value) { this.value = value; }
    T get() { return value; }
}

interface Repository<T, ID> {
    T findById(ID id);
    void save(T entity);
}

class Utils {
    static <T extends Comparable<T>> T max(T a, T b) {
        return a.compareTo(b) >= 0 ? a : b;
    }
}
```

- `T`、`E`、`K`、`V`、`R` 只是约定，不代表特殊能力；类型参数在声明时起约束作用；
- 泛型类中的静态成员不能使用类声明的类型参数，静态泛型方法要自己声明 `<T>`；
- 有界类型可以有多个上界：`<T extends Number & Comparable<T>>`，类在前、接口在后；
- 菱形写法 `new ArrayList<>()` 从 Java 7 起可用；`var list = new ArrayList<String>()` 从 Java 10 起可用，但不要漏掉右侧类型参数再期待编译器从上下文补出来。

### 7.2 为什么 `List<Object>` 不能接收 `List<String>`

数组是协变的，泛型是不变的：

```java
Object[] objects = new String[1];
objects[0] = 1;               // 编译通过，运行期 ArrayStoreException

List<Object> list = new ArrayList<String>(); // 编译错误
```

如果允许上面的赋值，就能往 `List<String>` 里塞 `Integer`，类型安全就失效了。需要表达“某个未知类型的列表”时用通配符。

### 7.3 通配符与 PECS

- `<? extends T>`：上界，读取安全（可以读出 `T`），不能写入具体类型（除 `null`）；
- `<? super T>`：下界，写入安全（可以写入 `T` 及其子类），读取只能拿到 `Object`；
- 记住 **PECS**：Producer Extends，Consumer Super。

```java
static double sum(List<? extends Number> nums) {
    double total = 0;
    for (Number n : nums) total += n.doubleValue();
    return total;
}

static void addNumbers(List<? super Integer> target) {
    target.add(1);
    target.add(2);
}
```

`List<Integer>` 可以传给 `sum`，`List<Number>` 或 `List<Object>` 可以传给 `addNumbers`；`List<?>` 可以读成 `Object`，不能随意写入。

### 7.4 类型擦除带来的限制

泛型信息在编译期检查，运行时大部分被擦除；需要知道具体类型的场景不能直接写：

```java
class Holder<T> {
    // T value = new T();          // 不能实例化 T
    // T[] arr = new T[10];        // 不能创建泛型数组
    // if (this instanceof T) {}   // 不能这样检查类型参数
}
```

实际影响：

- 不能 `new T()`、`new T[10]`、`T.class`；需要实例化时传入 `Class<T>` 或工厂函数；
- 不能对泛型参数做 `instanceof List<String>`，只能检查 `instanceof List<?>` 再逐元素检查；
- 两个方法不能因为泛型参数不同而重载：`f(List<String>)` 与 `f(List<Integer>)` 擦除后签名相同，编译错误；
- 不能 `catch (T e)`；泛型类也不能继承 `Throwable`；
- 编译器会在需要时生成桥接方法保持多态，这也是字节码里会多出合成方法的原因；详细字节码见 [Java 与编译原理](../../Java与计算机基础/编译原理.md)；
- 原始类型（`List`、`Map`）会关闭类型检查，产生 unchecked 警告，除非维护遗留代码，否则不要用；局部 `@SuppressWarnings("unchecked")` 不要扩大范围；
- 泛型变长参数 `static <T> List<T> of(T... items)` 会创建 Object 数组，编译器给出 unchecked 警告；如果方法确实是类型安全的，可用 `@SafeVarargs` 标注在 `static`、`final` 或 `private` 方法上，不要用它掩盖真正的堆污染。

### 7.5 泛型的实战用法

- 返回值泛型：仓储接口、分页结果 `Page<T>`、统一响应 `Result<T>`；
- 工具方法：`static <T> T requireNonNull(T obj)`、`static <T> List<T> listOf(T... items)`；
- 递归类型上界：`<T extends Comparable<? super T>>` 让子类也能参与排序；
- 需要运行时类型时显式传 `Class<T>` 或 `TypeReference`，不要指望擦除后的泛型。

## 8. 集合框架：常用 API 与选型

### 8.1 接口与实现选择

| 接口 | 常用实现 | 关键特点 | 典型场景 |
|---|---|---|---|
| `List` | `ArrayList` | 动态数组，随机访问 O(1)，中间增删 O(n) | 有序列表、结果集 |
| `List` | `LinkedList` | 双向链表，两端增删 O(1)，随机访问 O(n) | 很少单用，多作为 `Deque` |
| `Set` | `HashSet` | 无序，不允许重复，允许一个 `null` 元素 | 去重、存在性判断 |
| `Set` | `LinkedHashSet` | 保留插入顺序 | 去重且保持顺序 |
| `Set` | `TreeSet` | 按 `Comparable`/`Comparator` 排序，不允许 `null`（自然排序） | 排序去重、范围查询 |
| `Map` | `HashMap` | 平均 O(1)，允许一个 `null` key 和多个 `null` value | 通用映射 |
| `Map` | `LinkedHashMap` | 保留插入顺序或访问顺序 | 有序输出、LRU |
| `Map` | `TreeMap` | 按 key 排序，key 不能为 `null`（自然排序） | 范围查询、排序遍历 |
| `Queue`/`Deque` | `ArrayDeque` | 环形数组，两端 O(1)，不允许 `null` | 栈、队列、BFS |
| `Queue` | `PriorityQueue` | 二叉堆，按优先级出队，不允许 `null` | Top K、调度 |

底层数据结构、扩容、哈希冲突和红黑树细节见 [Java 与数据结构](../../Java与计算机基础/数据结构.md)，这里关注**怎么用、怎么选、什么时候会出错**。

### 8.2 常见创建方式与不可变性

```java
List<String> mutable = new ArrayList<>(List.of("a", "b"));
List<String> immutable = List.of("a", "b");      // Java 9+，不可增删改
List<String> copy = List.copyOf(mutable);         // Java 10+，独立不可变快照
List<String> view = Collections.unmodifiableList(mutable); // 只读视图，原列表变了它也变
```

- `Arrays.asList(1, 2, 3)` 返回定长列表：可以 `set`，不能 `add`/`remove`，且会写回原数组；
- `List.of`、`Set.of`、`Map.of` 是不可变集合，元素/键值不能为 `null`；需要保留顺序或允许 `null` 时用可变集合再拷贝；
- `Collections.unmodifiableList` 是视图，不是快照；`List.copyOf` 是快照，且拒绝 `null` 元素；
- `subList` 是原列表的视图，对原列表做结构性修改会让它失效并抛 `ConcurrentModificationException`，需要独立列表用 `new ArrayList<>(sub)`。

### 8.3 遍历时修改与删除

`for-each` 底层是迭代器，遍历时直接 `add`/`remove` 会触发 `fail-fast`：

```java
List<String> names = new ArrayList<>(List.of("a", "b", "c"));

// 错误：ConcurrentModificationException
// for (String name : names) {
//     if (name.equals("b")) names.remove(name);
// }

names.removeIf("b"::equals);                 // 推荐

Iterator<String> it = names.iterator();
while (it.hasNext()) {
    String name = it.next();
    if (name.equals("a")) it.remove();        // 迭代器自己的 remove 可以
}
```

`ConcurrentModificationException` 是尽力检测的结构性修改保护，不是线程安全保证；多线程读写请使用并发容器或加锁，不要寄希望于 `fail-fast`。

`List.remove` 有两个重载：`remove(int index)` 按下标，`remove(Object o)` 按元素。对 `List<Integer>` 调用 `remove(1)` 删的是下标 1，想删值为 1 的元素要写 `remove(Integer.valueOf(1))`。

### 8.4 `Map` 的现代写法

```java
Map<String, Integer> counts = new HashMap<>();
for (String word : List.of("java", "sql", "java")) {
    counts.merge(word, 1, Integer::sum);      // 不存在放入 1，存在则相加
}

Map<String, List<String>> grouped = new HashMap<>();
for (String word : List.of("java", "sql", "jdbc")) {
    grouped.computeIfAbsent(word.substring(0, 2), k -> new ArrayList<>()).add(word);
}

int n = counts.getOrDefault("python", 0);
```

- `putIfAbsent` 只在 key 不存在或值为 `null` 时写入；
- `computeIfAbsent` 适合懒加载值对象，但**不要在 mappingFunction 里修改同一个 Map**，也不要递归调用自己，容易触发 `ConcurrentModificationException` 或递归栈溢出；
- `compute`、`merge` 返回 `null` 会删除这个 key；
- `compute`/`merge` 的映射函数抛异常后，原 Map 不会留下半成品，但函数内部若有副作用要自己处理；
- 遍历 Map 时修改 Map 同样会触发 `fail-fast`，可以先复制或收集要删的 key 后统一删除。

### 8.5 排序、查找与工具方法

```java
List<String> list = new ArrayList<>(List.of("b", "a", "c"));
Collections.sort(list);
int index = Collections.binarySearch(list, "b"); // 必须先按同一顺序排好序

List<String> desc = new ArrayList<>(list);
desc.sort(Comparator.reverseOrder());
System.out.println(Arrays.toString(list.toArray()));
System.out.println(Collections.frequency(List.of(1, 1, 2), 1));
```

- `Arrays.sort` 基本类型用双轴快排，对象数组用 TimSort（稳定）；`List.sort` 稳定；
- 二分查找必须使用和排序时一致的比较器，否则结果未定义；
- `Collections.synchronizedList` 返回的是每个方法加锁的包装视图，复合操作（先检查再修改）仍不原子；
- 只读集合也要防 `null` 元素和后续修改，必要时在构造边界做 `List.copyOf`。

### 8.6 `EnumMap`、`EnumSet` 与 `Deque`

枚举作为 key 时优先用 `EnumMap`，内存更小、遍历顺序为枚举声明顺序；`EnumSet` 用位向量表示枚举集合，适合权限位、状态集合：

```java
EnumMap<OrderStatus, Integer> counts = new EnumMap<>(OrderStatus.class);
EnumSet<OrderStatus> active = EnumSet.of(OrderStatus.CREATED, OrderStatus.PAID);
```

栈和队列优先用 `ArrayDeque`，不要用老的 `Stack`（继承 `Vector`、每个方法加锁、API 语义不直观）：

```java
Deque<Integer> stack = new ArrayDeque<>();
stack.push(1);
stack.push(2);
int top = stack.pop();   // 2

Deque<Integer> queue = new ArrayDeque<>();
queue.offer(1);
queue.offer(2);
int head = queue.poll(); // 1
```

`ArrayDeque` 不允许 `null`，需要存 `null` 时先考虑是否真的需要，或者用 `LinkedList`。

## 9. 异常与资源管理

### 9.1 异常体系与分类

```text
Object
└─ Throwable
   ├─ Error                 JVM 级错误：OutOfMemoryError、StackOverflowError
   └─ Exception
      ├─ RuntimeException   非受检：NullPointerException、IllegalArgumentException
      │  └─ ...
      └─ 其他 Exception       受检：IOException、SQLException
```

- **受检异常**：`Throwable` 的子类中，除去 `Error` 和 `RuntimeException` 及其子类；编译器强制调用方捕获或声明；
- **非受检异常**：`RuntimeException` 及其子类（以及 `Error`）；编译器不强制处理；
- 业务异常通常继承 `RuntimeException`，避免每个方法都写 `throws`；IO、网络、解析等可恢复的外部错误保留受检异常或转换为业务异常；
- 不要随意 `catch (Throwable)` 或 `catch (Error)`，除非在框架边界做最终隔离，并且处理完后仍要保留合理语义。

### 9.2 `throw`、`throws`、捕获与恢复

- `throw` 在方法体内抛出一个具体异常对象；
- `throws` 写在方法声明上，告诉调用方可能出现的受检异常；
- 捕获异常后要么处理、要么带上下文重新抛出，不要静默吞掉：

```java
try {
    parse(input);
} catch (NumberFormatException e) {
    throw new IllegalArgumentException("invalid input: " + input, e); // 保留 cause
}
```

不要用异常做正常控制流；循环里用异常来判断结束既慢又难读。捕获顺序要从子类到父类，多异常捕获用 `|` 分隔且变量隐式 `final`：

```java
try {
    Files.writeString(path, content);
} catch (NoSuchFileException | AccessDeniedException e) {
    log.warn("cannot write {}", path, e);
    throw new StorageException("write failed", e);
}
```

### 9.3 `finally` 的语义与坑

`finally` 会在正常情况下执行，也在异常或 `return` 时执行；`System.exit()`、JVM 崩溃等极端情况例外。

```java
try {
    return 1;
} finally {
    System.out.println("cleanup");
}
```

返回结果是 1，但 `cleanup` 会打印。坑在于：

- 在 `finally` 里 `return`、`break`、`continue` 会覆盖 `try` 的返回值和异常，禁止这样写；
- 多个资源手写 `finally` 时关闭顺序反了、一个 `close` 抛异常导致后面的关不了、关闭异常覆盖业务异常，都是常见事故；
- 关闭时逐个判空、每个 `close` 单独 try-catch 能缓解问题，但更推荐 try-with-resources。

### 9.4 try-with-resources 与 suppressed 异常

实现 `AutoCloseable`（`Closeable` 是它的子接口）的资源可以交给 try-with-resources：

```java
Path src = Path.of("input.txt");
Path dst = Path.of("output.txt");
try (InputStream in = Files.newInputStream(src);
     OutputStream out = Files.newOutputStream(dst)) {
    in.transferTo(out);
}
```

- 资源按声明的逆序关闭；
- 只关闭初始化成功的资源；
- 如果主逻辑抛异常，关闭时又抛异常，关闭异常会作为 **suppressed** 附加在主异常上，不会覆盖主异常；
- 如果主逻辑没有异常，关闭异常本身会被抛出；
- Java 9 起可以把已经是 `final` 或 effectively final 的变量直接写进 `try（resource）`。

```java
try (reader; writer) {   // Java 9+，变量必须是 final 或 effectively final
    // ...
}
```

自定义 `AutoCloseable.close()` 时不要写可能吞掉异常的 `catch`，让异常按上述规则传播。

### 9.5 自定义异常与边界设计

```java
public class OrderNotFoundException extends RuntimeException {
    private final long orderId;

    public OrderNotFoundException(long orderId) {
        super("order not found: " + orderId);
        this.orderId = orderId;
    }

    public long getOrderId() {
        return orderId;
    }
}
```

- 异常类名要能表达失败原因，消息里带可定位的 ID、参数或上下文，但不要泄露密码、完整身份证号；
- 保留 cause，不要只 `throw new BizException("fail")` 丢掉根因；
- 在服务边界统一处理并记录日志，底层只负责抛出或翻译异常；日志不要每层都打一遍；
- `assert` 默认关闭，只适合开发期内部不变量，不能代替参数校验；参数校验用 `Objects.requireNonNull`、`if (...) throw IllegalArgumentException` 或 Bean Validation；
- 捕获 `InterruptedException` 后要么继续抛出，要么恢复中断标志 `Thread.currentThread().interrupt()`，不要吞掉中断信号（见「线程的创建与生命周期」）。

## 10. Lambda、Stream 与 Optional

### 10.1 函数式接口与 Lambda

函数式接口是只有一个抽象方法的接口；`default`、`static` 和从 `Object` 继承的方法不占这个计数。

```java
@FunctionalInterface
interface PriceRule {
    BigDecimal apply(BigDecimal price);
}

PriceRule discount = price -> price.multiply(new BigDecimal("0.9"));
```

常用内建接口：

| 接口 | 输入 → 输出 | 常用方法 |
|---|---|---|
| `Function<T,R>` | T → R | `apply`、`andThen`、`compose` |
| `Predicate<T>` | T → boolean | `test`、`and`、`or`、`negate` |
| `Consumer<T>` | T → void | `accept`、`andThen` |
| `Supplier<T>` | () → T | `get` |
| `UnaryOperator<T>` | T → T | `Function` 的特化 |
| `BinaryOperator<T>` | (T,T) → T | `BiFunction` 的特化 |
| `BiFunction<T,U,R>` | (T,U) → R | `apply` |
| `IntFunction`、`ToIntFunction` 等 | 基本类型特化 | 减少装箱 |

Lambda 只能捕获 effectively final 的局部变量：

```java
int base = 10;
Function<Integer, Integer> add = x -> x + base;
// base = 20;  // 编译错误
```

Lambda 里的 `this` 指向外围实例，不像匿名类那样有自己的 `this`；方法引用包括静态方法、实例方法、特定对象的实例方法、构造器四种形式：

```java
Function<String, Integer> parse = Integer::parseInt;
Supplier<List<String>> factory = ArrayList::new;
Consumer<String> printer = System.out::println;
```

循环里不要把可变的共享状态塞进 Lambda 做副作用，Stream 的并行执行会让这类代码更难推理。

### 10.2 Stream 的生命周期

Stream 分三个阶段：创建、中间操作、终止操作。中间操作是惰性的，只有终止操作才会执行：

```java
List<String> names = List.of("alice", "bob", "carol");

List<String> result = names.stream()
        .filter(name -> name.length() > 3)   // 中间操作，惰性
        .map(String::toUpperCase)            // 中间操作
        .toList();                           // 终止操作，Java 16+
```

常见操作：

- 创建：`collection.stream()`、`Arrays.stream(array)`、`Stream.of(...)`、`IntStream.rangeClosed(1, 10)`、`Files.lines(path)`；
- 中间：`filter`、`map`、`flatMap`、`distinct`、`sorted`、`limit`、`skip`、`peek`、`takeWhile`/`dropWhile`（9+）；
- 终止：`toList`、`collect`、`forEach`、`reduce`、`count`、`min`/`max`、`anyMatch`/`allMatch`/`noneMatch`、`findFirst`/`findAny`、`toArray`。

Stream 只能消费一次，复用会抛 `IllegalStateException`：

```java
Stream<String> stream = names.stream();
stream.count();
// stream.findFirst(); // IllegalStateException: stream has already been operated upon or closed
```

### 10.3 常用归约与 `Collectors`

```java
record Order(String customer, int amount) {}

List<Order> orders = List.of(
        new Order("alice", 120),
        new Order("bob", 80),
        new Order("alice", 50));

Map<String, Integer> totalByCustomer = orders.stream()
        .collect(Collectors.groupingBy(Order::customer,
                Collectors.summingInt(Order::amount)));

Map<String, Long> countByCustomer = orders.stream()
        .collect(Collectors.groupingBy(Order::customer, Collectors.counting()));

String customerNames = orders.stream()
        .map(Order::customer)
        .distinct()
        .collect(Collectors.joining(", "));

int total = orders.stream().mapToInt(Order::amount).sum();
```

常见陷阱：

- `Collectors.toMap(key, value)` 默认遇到重复 key 会抛 `IllegalStateException`，需要提供合并函数：`toMap(Order::customer, Order::amount, Integer::sum)`；值为 `null` 也会抛 NPE；
- `toList()` 返回不可修改列表，`Collectors.toList()` 返回可变列表（但不保证具体实现）；需要不可变可再 `List.copyOf`，需要保序用 `toCollection(LinkedHashSet::new)` / `LinkedHashMap::new`；
- `peek` 主要用来调试，不要依赖它执行关键业务逻辑，流被短路时 `peek` 可能不执行；
- `sorted` 对大数据集是全量排序，先过滤再排序；
- `findAny` 在并行流上不保证返回第一个，需要确定结果用顺序流或 `findFirst`。

### 10.4 Optional

`Optional<T>` 表示“可能没有值”，主要用作**方法返回值**，而不是字段、参数或集合元素：

```java
Optional<User> findUser(long id) {
    return Optional.ofNullable(repository.get(id));
}

String name = findUser(7)
        .map(User::name)
        .filter(s -> !s.isBlank())
        .orElse("匿名用户");

User user = findUser(7)
        .orElseThrow(() -> new UserNotFoundException(7));
```

- 创建：`Optional.empty()`、`Optional.of(value)`（不允许 `null`）、`Optional.ofNullable(value)`；
- 转换：`map` 自动包一层，`flatMap` 用于返回另一个 `Optional` 的方法；`filter` 不满足时变空；
- 兜底：`orElse` 直接求值，`orElseGet` 惰性求值，带耗时/副作用逻辑时用 `orElseGet`；
- 不要写 `optional.isPresent()` 后再 `optional.get()`，用 `map`/`ifPresent`/`orElseThrow`；
- 不要用 `Optional` 作为实体字段或方法参数，序列化、反射和 API 语义都会变复杂；集合里直接用空集合或 `null` 约定并写清楚。

### 10.5 并行流与选择建议

```java
long count = IntStream.rangeClosed(1, 1_000_000)
        .parallel()
        .filter(n -> n % 2 == 0)
        .count();
```

并行流底层使用公共的 `ForkJoinPool.commonPool()`，默认并行度约为 CPU 核数，不是为阻塞 IO 设计的：

- 不要用并行流执行数据库查询、HTTP 调用等阻塞任务，会占满公共池影响其他任务；
- 共享可变状态、`forEach` 里写外部集合是线程安全问题；
- 有序流的结果顺序通常保留，但 `forEach` 不保证顺序，需要顺序用 `forEachOrdered`；
- 数据量小、操作很轻或需要大量装箱时，并行不一定更快；先测量再决定；
- 有明确线程池隔离需求时用 `CompletableFuture` 或 `ExecutorService`，不要把业务线程塞进公共池。

普通转换、过滤和聚合用 Stream 可读性更好；包含复杂控制流（`break`、多个返回值、受检异常）时用普通循环更清晰，不必强行函数式。

## 11. 日期时间、格式化与常用工具

### 11.1 `java.time` 的核心类型

Java 8 引入的 `java.time` 取代了可变且线程不安全的 `Date`/`Calendar`/`SimpleDateFormat`：

| 类型 | 是否带时区 | 用途 |
|---|---|---|
| `Instant` | 否，UTC 时间点 | 时间戳、日志、跨系统传输 |
| `LocalDate` | 否 | 生日、账单日等日期 |
| `LocalTime` | 否 | 每天几点 |
| `LocalDateTime` | 否 | 本地日期时间，不代表某个绝对时刻 |
| `ZonedDateTime` | 是，带 `ZoneId` | 跨时区显示和计算 |
| `OffsetDateTime` | 是，只带偏移 | 固定偏移的场景，如接口协议 |
| `Duration` | — | 基于秒/纳秒的时长 |
| `Period` | — | 基于年月日的间隔 |
| `ZoneId` | — | 时区，如 `Asia/Shanghai`、`Europe/Berlin` |

```java
Instant now = Instant.now();
LocalDate today = LocalDate.now(ZoneId.of("Asia/Shanghai"));
LocalDate deadline = today.plusDays(30);
boolean overdue = deadline.isBefore(today);

Duration d = Duration.between(Instant.parse("2026-01-01T00:00:00Z"), now);
System.out.println(d.toHours());
```

### 11.2 时区、夏令时与存储约定

- 跨系统保存和传输用 `Instant`（或 epoch 毫秒）+ UTC，展示时再转成用户时区；
- `LocalDateTime` 只表示“墙上时间”，没有时区，不能直接当绝对时刻比较或存储；要确定时刻必须结合 `ZoneId`；
- `ZonedDateTime` 在夏令时切换时可能出现不存在的本地时间或重复时间，金融、排程若使用当地时区要专门处理 gap/overlap；
- 只写 `ZonedDateTime.now()` 会使用 JVM 默认时区，生产环境要明确时区或由配置注入 `Clock`/`ZoneId`，便于测试。

```java
Instant instant = Instant.parse("2026-03-29T01:30:00Z");
ZonedDateTime berlin = instant.atZone(ZoneId.of("Europe/Berlin"));
System.out.println(berlin); // 时区、夏令时转换都在 ZoneRules 里处理
```

旧 API 互操作：

```java
Date legacy = Date.from(instant);
Instant back = legacy.toInstant();

Date old = new SimpleDateFormat("yyyy-MM-dd").parse("2026-01-01"); // 仅旧代码兼容
```

`SimpleDateFormat` 不是线程安全的，也不能复用成静态字段；新代码统一用 `DateTimeFormatter`（不可变、线程安全）。

### 11.3 格式化与解析

```java
DateTimeFormatter fmt = DateTimeFormatter.ofPattern("uuuu-MM-dd HH:mm:ss", Locale.ROOT);
String text = LocalDateTime.of(2026, 1, 2, 3, 4, 5).format(fmt);
LocalDateTime parsed = LocalDateTime.parse("2026-01-02 03:04:05", fmt);
```

- 优先用 ISO 常量：`DateTimeFormatter.ISO_LOCAL_DATE`、`ISO_INSTANT`；
- 解析用 `uuuu` 表示年份比 `yyyy`（year-of-era）少一个 era 相关的坑，严格解析时尤其明显；
- 模式里带文字（如月份英文名）时固定 `Locale`，不要依赖 JVM 默认 Locale；
- 解析失败抛 `DateTimeParseException`，接口入参要转换为 400 或业务异常；
- `DateTimeFormatter` 是不可变的，可以安全地作为 `static final` 复用。

### 11.4 数字格式化、正则与常用工具

```java
System.out.println(String.format(Locale.ROOT, "%,.2f", 12345.678)); // 12,345.68

Pattern orderId = Pattern.compile("^ORD-(\\d+)$");
Matcher m = orderId.matcher("ORD-42");
if (m.matches()) {
    System.out.println(m.group(1)); // 42
}

String clean = orderId.matcher("ORD-42").replaceAll("id=$1");
```

- `DecimalFormat`/`NumberFormat` 不是线程安全的，每次使用新建或用 `ThreadLocal`，更好的方式是每次格式化创建局部对象；
- 正则预编译，避免在循环中反复 `Pattern.compile`；处理用户输入注意灾难性回溯，能用字符串方法解决就不要写复杂正则；
- `Objects.requireNonNull(x, "x")`、`Objects.requireNonNullElse(x, fallback)`（9+）、`Objects.toString(x, "")`、`Arrays.toString/equals/hashCode` 是常用空值和工具方法；
- 读取 classpath 资源用 `try (InputStream in = Main.class.getResourceAsStream("/config.properties"))`，不要忘记资源可能为 `null`。

```java
Properties props = new Properties();
try (InputStream in = Main.class.getResourceAsStream("/config.properties")) {
    if (in != null) {
        props.load(in);
    }
}
```

## 12. IO 与文件操作

### 12.1 字节流与字符流

- `InputStream` / `OutputStream` 处理字节，适合二进制、网络、文件原样复制；
- `Reader` / `Writer` 处理字符，内部做编码转换，适合文本；
- 套缓冲流减少系统调用，不要对已经缓冲的流重复包装；
- 读写完成后关闭流，优先 try-with-resources。

```java
try (InputStream in = new ByteArrayInputStream("abc".getBytes(StandardCharsets.UTF_8));
     ByteArrayOutputStream out = new ByteArrayOutputStream()) {
    in.transferTo(out);                       // Java 9+，复制全部字节
    System.out.println(out.toString(StandardCharsets.UTF_8));
}
```

控制台输入用 `Scanner` 或 `BufferedReader`；生产代码不依赖 `System.in`，而是从模块边界拿输入流。`System.out` 默认带缓冲，日志和诊断信息不要混用 `System.out`/`System.err` 做业务输出。

### 12.2 `Path`、`Files` 与现代文件 API

```java
Path dir = Path.of("data");                       // Java 11+
Files.createDirectories(dir);
Path file = dir.resolve("orders.txt");

Files.writeString(file, "第一行\n第二行\n", StandardCharsets.UTF_8);

String content = Files.readString(file, StandardCharsets.UTF_8);

try (Stream<String> lines = Files.lines(file, StandardCharsets.UTF_8)) {
    lines.filter(line -> !line.isBlank())
         .forEach(System.out::println);
}
```

`Files.lines` 返回的 Stream 持有文件句柄，必须 try-with-resources 关闭；大文件不要 `Files.readAllLines` 或 `Files.readString` 整体读入内存，改用流式逐行处理。

目录遍历和文件属性：

```java
try (Stream<Path> paths = Files.list(dir)) {       // 只看当前目录；递归用 Files.walk
    paths.filter(Files::isRegularFile).forEach(System.out::println);
}

long size = Files.size(file);
boolean exists = Files.exists(file);
Path temp = Files.createTempFile("order-", ".tmp");
Files.move(temp, dir.resolve("order.tmp"), StandardCopyOption.REPLACE_EXISTING);
```

- `Files.exists` 在权限不足等情况下可能返回 `false`，关键路径需要结合异常处理；
- `Files.copy`/`move` 默认不覆盖目标，需要覆盖要带 `REPLACE_EXISTING`，跨文件系统移动要加 `COPY_ATTRIBUTES` 并不能保证原子性；
- 文件的字符集不明确时不要用 `FileReader`/`FileWriter` 的无参构造器，显式指定 `StandardCharsets.UTF_8`；
- `BufferedReader.readLine()` 遇到 EOF 返回 `null`，不要用 `ready()` 判断是否读完；`InputStream.available()` 也不等于剩余文件长度或 EOF。

### 12.3 序列化

Java 原生序列化用 `ObjectOutputStream`/`ObjectInputStream`，对象必须实现 `Serializable`，可以声明 `serialVersionUID`：

```java
record User(String id, String name) implements Serializable {
    @Serial
    private static final long serialVersionUID = 1L;
}
```

生产代码注意：

- Java 原生序列化把类结构、字段和流绑定在一起，版本变更容易 `InvalidClassException`；
- 反序列化不可信字节会带来安全风险，不要反序列化外部输入；对外数据使用 JSON/Protobuf 等明确协议；
- `serialVersionUID` 不写时编译器会按类结构生成，改动类后可能不兼容；显式声明并保持兼容演进；
- 序列化不会调用构造器，单例/不可变对象的反序列化要额外处理（`readResolve` 等）；
- NIO 的 Channel/Buffer/Selector 是另一层模型，和文件描述符、多路复用的关系见 [Java 与操作系统](../../Java与计算机基础/操作系统.md) 与 [Java 与计算机网络](../../Java与计算机基础/计算机网络.md)。

## 13. 注解、反射与动态代理

### 13.1 注解定义与元注解

```java
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
@Documented
public @interface Timed {
    String value() default "";
}
```

- `@Retention`：`SOURCE` 只保留在源码（如 `@Override`），`CLASS` 保留到字节码但不一定被反射读取，`RUNTIME` 运行时可反射读取；不写默认 `CLASS`；
- `@Target`：限定注解能标注的位置（类、方法、字段、参数、构造器等）；
- `@Documented` 是否进入 Javadoc，`@Inherited` 仅对类继承生效（接口实现不会继承注解），`@Repeatable` 允许重复标注；
- 注解元素只能是基本类型、`String`、`Class`、枚举、注解或它们的数组，不能是普通对象或 `Optional`；
- 常见内置注解：`@Override`、`@Deprecated`（Java 9 起可写 `since`、`forRemoval`）、`@SuppressWarnings`、`@FunctionalInterface`、`@SafeVarargs`；
- Spring 的 `@Service`、`@Transactional` 等属于框架注解，原理同样依赖运行时反射和代理；具体用法看 [Spring 开发基础](./Spring开发基础.md)。

### 13.2 反射

```java
Method method = UserService.class.getMethod("findById", long.class);
Object result = method.invoke(service, 7L);
```

常用入口：

- `Class.forName("com.example.User")` 会触发类加载并初始化；`User.class` 不会立即初始化；
- `getMethods()` 返回公开方法（含继承），`getDeclaredMethods()` 返回本类声明的方法（含私有），其他 `getDeclared*` 同理；
- `getField`/`getMethod` 只能访问 `public`，访问私有成员需要 `setAccessible(true)`，Java 9+ 模块强封装下会抛 `InaccessibleObjectException`，生产代码不应依赖“反射强行打开 JDK 内部”；
- `Method.invoke` 的异常会包装成 `InvocationTargetException`，真实异常在 `getCause()`；
- 反射调用有性能开销，且破坏编译期检查和封装，适合框架、序列化、测试工具，不适合普通业务路径；高频反射场景由框架做缓存或改用 `MethodHandle`/代码生成。

```java
for (Method method : UserService.class.getDeclaredMethods()) {
    if (method.isAnnotationPresent(Timed.class)) {
        System.out.println(method.getName());
    }
}
```

反射还能读 `record` 组件、注解和泛型签名，但泛型在擦除后的运行时信息有限，需要 `getGenericReturnType`/`TypeReference` 之类手段拿到更完整的类型。

### 13.3 动态代理

JDK 动态代理只能代理接口：

```java
OrderService target = new OrderServiceImpl();
OrderService proxy = (OrderService) Proxy.newProxyInstance(
        OrderService.class.getClassLoader(),
        new Class<?>[]{OrderService.class},
        (p, method, args) -> {
            System.out.println("before " + method.getName());
            try {
                return method.invoke(target, args);
            } catch (InvocationTargetException e) {
                throw e.getCause();
            }
        });
```

- 代理对象实现接口，所有方法调用先进入 `InvocationHandler`；
- 目标对象内部调用自己的方法（`this.foo()`）不会重新经过代理，这是 Spring AOP “自调用失效”的根源之一；
- 不能代理类，CGLIB/ByteBuddy 通过生成子类实现类代理，`final` 类和 `final` 方法无法代理；
- 代理对象的 `equals`/`hashCode`/`toString` 也会被拦截，编写拦截器时注意不要递归调用自身。

## 14. 线程与异步任务：语言层 API

> 这一节只覆盖 Java 语言和标准库里创建线程、同步、线程上下文和异步编排的基本 API；线程状态与 OS 线程的映射、线程池参数、虚拟线程的调度细节见 [Java 与操作系统](../../Java与计算机基础/操作系统.md)。

### 14.1 线程的创建与生命周期

实现任务用 `Runnable`（无返回值）或 `Callable<V>`（有返回值、可抛受检异常）；执行用 `Thread` 或 `ExecutorService`：

```java
Runnable task = () -> System.out.println("run in " + Thread.currentThread().getName());

Thread thread = new Thread(task, "worker-1");
thread.start();       // 启动新线程；直接调用 run() 仍在当前线程执行
thread.join();        // 等待该线程结束
```

线程状态：`NEW`、`RUNNABLE`、`BLOCKED`、`WAITING`、`TIMED_WAITING`、`TERMINATED`。`sleep` 不会释放锁；`wait` 必须在持有对象监视器时调用，会释放锁并进入等待队列；`join` 底层也是等待线程结束。不要调用已废弃的 `stop`/`suspend`/`resume`，停止任务通过中断协作完成：

```java
Thread worker = new Thread(() -> {
    while (!Thread.currentThread().isInterrupted()) {
        // 执行任务；阻塞方法抛出 InterruptedException 时退出或恢复中断
    }
});
worker.start();
worker.interrupt();   // 只是设置中断标志，不会强制杀死线程
```

捕获 `InterruptedException` 后不要吞掉：要么继续向上抛出，要么调用 `Thread.currentThread().interrupt()` 恢复标志。

### 14.2 `synchronized`、`wait`/`notify` 与 `volatile`

```java
class Counter {
    private int count;

    synchronized void increment() {   // 等价于 synchronized (this)
        count++;
    }

    synchronized int get() {
        return count;
    }
}
```

- `synchronized` 实例方法锁当前对象，静态方法锁 `Class` 对象，代码块锁括号里的对象；同一线程可重入；
- `wait`/`notify`/`notifyAll` 必须通过同一个锁对象调用，并且必须在 `synchronized` 块内；调用 `wait` 会释放锁，返回前重新竞争锁；
- 等待条件要放在 `while` 循环里，防止虚假唤醒和被其他线程抢先改变条件；
- 修改共享状态的复合操作才需要锁；如果只是让一个线程读到另一个线程写入的值，`volatile` 可以保证可见性和禁止重排，但 `count++` 不是原子操作：

```java
volatile boolean running = true;
```

双重检查锁单例中实例字段必须 `volatile`，否则可能发布未完全构造的对象。更复杂的原子性、读写锁、并发容器和内存模型规则在生产中优先用 `java.util.concurrent` 的现成工具，不要自己拼装。

### 14.3 `ThreadLocal` 与上下文传递

`ThreadLocal` 为每个线程保存一份独立副本，常用于请求上下文、日期格式化器、事务连接等；但线程池会复用线程，用完必须清理：

```java
private static final ThreadLocal<String> REQUEST_ID = new ThreadLocal<>();

void handle(String requestId) {
    REQUEST_ID.set(requestId);
    try {
        // 当前线程内任意方法通过 REQUEST_ID.get() 获取
    } finally {
        REQUEST_ID.remove();   // 在线程池里尤其重要，避免上一个请求的上下文残留
    }
}
```

- 不 `remove()` 可能造成内存泄漏：`ThreadLocalMap` 的 key 是弱引用，value 是强引用，线程存活时值可能无法回收；
- `InheritableThreadLocal` 只在子线程创建时复制一次，线程池复用线程时不会重新复制，不适合池化场景；
- 异步任务不共享 `ThreadLocal`，需要显式传参或使用上下文传播库；Java 21 的 `ScopedValue` 是更安全的替代方案（预览），Java 25 转正，见「Java 8 / 11 / 17 / 21 / 25 特性地图」。

### 14.4 `Future` 与 `CompletableFuture`

`ExecutorService` 提交任务返回 `Future`，`get()` 会阻塞并抛出受检异常，超时用 `get(timeout, unit)`；Java 19 起 `ExecutorService` 实现了 `AutoCloseable`，可以用 try-with-resources 做关闭：

```java
ExecutorService pool = Executors.newFixedThreadPool(4);
try {
    Future<Integer> future = pool.submit(() -> 1 + 2);
    System.out.println(future.get());
} finally {
    pool.shutdown();   // 不再接收新任务，等待已提交任务完成
}
```

Java 8 引入的 `CompletableFuture` 用于组合异步任务：

```java
CompletableFuture<String> future = CompletableFuture
        .supplyAsync(() -> "order-42")
        .thenApply(String::toUpperCase)
        .exceptionally(ex -> "UNKNOWN");

System.out.println(future.join());  // ORDER-42；join 抛 CompletionException
```

- 默认的 `*Async` 方法使用 `ForkJoinPool.commonPool()`，可能被业务阻塞任务拖垮；需要隔离时传入自己的 `Executor`；
- `thenApply` 负责转换结果，`thenCompose` 连接返回另一个 `CompletableFuture` 的方法，`thenCombine` 合并两个独立异步结果；
- `exceptionally`/`handle`/`whenComplete` 处理异常和清理，异常未处理时 `get`/`join` 才会暴露；
- `join` 不需要写受检异常，适合 lambda 内使用，但异常会包成 `CompletionException`；
- 等待多个任务用 `allOf`，任一完成用 `anyOf`；`orTimeout` 和 `completeOnTimeout` 是 Java 9+ 的超时 API；
- 不要把 `join()` 放在公共池任务里等待另一个公共池任务，嵌套阻塞可能导致线程饥饿。

### 14.5 并发工具的边界

`java.util.concurrent` 还提供 `ConcurrentHashMap`、`CopyOnWriteArrayList`、`BlockingQueue`、`ReentrantLock`、`ReadWriteLock`、`CountDownLatch`、`Semaphore`、`CyclicBarrier`、原子类等。它们解决的是语言层无法用单个 `synchronized` 优雅表达的并发控制，但并发正确性取决于状态共享范围、锁粒度和阻塞模型，不能只背 API。先画出线程之间的共享状态和操作顺序，再选择工具；排查死锁、线程泄漏和服务停机问题使用线程转储（`jstack`/`jcmd Thread.print`）和 JFR 记录，相关操作系统视角见 [Java 与操作系统](../../Java与计算机基础/操作系统.md)。

## 15. Java 8 / 11 / 17 / 21 / 25 特性地图

这一节是一张“版本到特性”的索引，前面章节已经展开的语法给链接或短例，不再重复讲原理。

### 15.1 各版本速览

| 版本 | 进入日常开发的主要特性 | 说明 |
|---|---|---|
| 8 | Lambda、Stream、Optional、函数式接口、接口 `default`/`static` 方法、`java.time`、`CompletableFuture`、Base64、Metaspace | 大多数现代 Java 风格的起点 |
| 9 | 模块系统 JPMS、JShell、`List.of`/`Map.of`/`Set.of`、接口 `private` 方法、try-with-resources 用 effectively final 变量、G1 成为默认 GC | 模块边界影响反射和依赖管理 |
| 10 | 局部变量 `var`、`List.copyOf`、`Collectors.toUnmodifiableList`、Optional 无参 `orElseThrow` | 语法糖和小工具 |
| 11 | `HttpClient` 正式、`Files.readString/writeString`、`Path.of`、String `isBlank/strip/repeat/lines`、Lambda 参数 `var`、`java` 单文件源码运行 | 大量实用 API 落地 |
| 12–13 | `switch` 表达式预览、`Collectors.teeing`、String `indent/transform`、文本块预览 | 预览特性不要上生产 |
| 14 | `switch` 表达式转正、`instanceof` 模式匹配预览、`record` 预览、Helpful NPE、`@Serial` | `switch` 箭头与 `yield` 正式可用 |
| 15 | 文本块转正、`record` 第二次预览、密封类预览、Hidden Classes、ZGC 转正、移除 Nashorn | 文本块开始替代拼 SQL/JSON |
| 16 | `record` 转正、`instanceof` 模式匹配转正、密封类第二次预览、`Stream.toList()`、Unix 域套接字 | 记录类与模式匹配进入日常 |
| 17 | 密封类转正、`switch` 模式匹配预览、恢复 always-strict 浮点语义、增强伪随机数生成器 | 第一个新节奏 LTS |
| 18–20 | `switch` 模式匹配多次预览、记录模式预览、虚拟线程预览、`ExecutorService` 实现 `AutoCloseable`（19+）、`ScopedValue`/结构化并发孵化或预览、UTF-8 默认字符集（JEP 400） | 语法与 Loom 项目积累 |
| 21 | `switch` 模式匹配、记录模式转正、虚拟线程、顺序集合、`ScopedValue`/字符串模板预览 | 大量 LTS 特性集中在协作式并发和模式匹配 |
| 22–24 | 未命名变量/模式、FFM API 转正（22）、Stream Gatherers 转正（24）、Class-File API 转正（24）、原始类型模式预览、模块导入预览、简单源文件预览 | 多为 Java 25 的铺垫 |
| 25 | 紧凑源文件与实例 `main`、模块导入声明、灵活构造器体、`ScopedValue` 转正、KDF API（JEP 510）、AOT 命令行与 JFR 增强 | 当前 LTS，重点降低上手门槛并完善并发上下文 |

较新的 Java 25 语法需要 JDK 25；上面的 17/21 代码在 JDK 21 下即可验证，8/11 的特性在更高版本仍然兼容。预览特性（preview）默认不启用，需要 `--enable-preview`，不要把它们当成稳定 API。

### 15.2 Java 8：Lambda、Stream 与日期 API

```java
List<String> upper = Arrays.asList("a", "b").stream()   // Java 8 写法
        .map(String::toUpperCase)
        .collect(Collectors.toList());                 // Stream.toList 要到 Java 16

Optional<String> first = upper.stream().findFirst();
LocalDate today = LocalDate.now();
```

Java 8 还可以用 `default` 方法给已有接口增加默认实现，用 `CompletableFuture` 组合异步任务；这些都在前文讲清楚，不再用“新特性”方式重复。

### 15.3 Java 11：`var` 与标准库补齐

```java
var text = Files.readString(Path.of("config.txt"));
var client = HttpClient.newHttpClient();         // java.net.http.HttpClient
HttpRequest request = HttpRequest.newBuilder(URI.create("https://example.com")).build();
```

`HttpClient` 支持同步/异步请求和 HTTP/2，日常 HTTP 调用不必再手动引第三方客户端；`Files.readString/writeString` 默认 UTF-8，适合小文件，大文件仍用流式读取。

### 15.4 Java 17：记录、密封类与模式匹配入门

```java
record Point(int x, int y) {}

sealed interface Event permits Created, Deleted {}
record Created(String id) implements Event {}
record Deleted(String id, String reason) implements Event {}

static String describe(Object obj) {
    if (obj instanceof String s) {   // instanceof 模式匹配：Java 16+
        return "text:" + s;
    }
    return "unknown";
}
```

Java 17 已支持 `instanceof String s`（16+）、`record`（16+）、密封类（17+）和文本块（15+）；记录模式与 `switch` 模式匹配要等到 Java 21。

### 15.5 Java 21：模式匹配、顺序集合与虚拟线程

```java
List<String> names = List.of("alice", "bob", "carol");
System.out.println(names.getFirst() + " / " + names.getLast()); // 顺序集合，Java 21
for (String name : names.reversed()) {
    System.out.println(name);
}

try (var executor = Executors.newVirtualThreadPerTaskExecutor()) { // 虚拟线程，Java 21
    Future<String> result = executor.submit(() -> "done");
    System.out.println(result.get());
}
```

虚拟线程极大降低了“一请求一线程”的成本，但仍要避免在虚拟线程里长时间持有锁、阻塞池化资源或滥用 `ThreadLocal`；它的调度与线程固定问题见 [Java 与操作系统](../../Java与计算机基础/操作系统.md)。`ScopedValue` 在 21 是预览，25 转正。

### 15.6 Java 25：更简洁的入口与上下文

JDK 25 中与语言写法直接相关的定稿特性：

```java
// Java 25+：紧凑源文件 + 实例 main
void main() {
    System.out.println("Hello, Java 25");
}
```

```java
// Java 25+：模块导入，导入一个模块导出的所有包
import module java.base;
import module java.sql;

void demo() {
    System.out.println("java.base is imported");
}
```

```java
// Java 25+：构造器体中的语句可以出现在 super(...) 之前
class ServerConfig extends BaseConfig {
    ServerConfig(String rawHost) {
        Objects.requireNonNull(rawHost, "rawHost");
        super(rawHost.trim());
    }
}
```

- 紧凑源文件、实例 `main` 和模块导入降低了写小工具和初学者的门槛，大型项目仍建议保留明确的 package/import；
- 灵活构造器体允许在调用 `super`/`this` 前做校验和准备，但此前不能访问正在构造的对象；
- `ScopedValue`（JEP 506）用于在有限作用域内绑定不可变上下文，适合替代部分 `ThreadLocal`，尤其跨虚拟线程传递上下文，API 与使用限制以 25 的 JEP 为准；
- 25 仍保留预览特性（如原始类型模式匹配等），预览特性使用 `--enable-preview` 并在编译和运行时同时开启，升级时关注 JEP 状态。

## 16. 高频陷阱与自测

### 16.1 排查用速查表

| 现象 | 常见原因 | 正确做法 | 章节 |
|---|---|---|---|
| 包装类 `==` 偶尔为真偶尔为假 | 自动装箱命中缓存或碰巧复用 | 用 `equals` 或先拆箱 | 2.6 |
| 金额计算差 0.01 | 用 `double` 做十进制运算 | `BigDecimal` + 字符串构造 + 指定舍入 | 2.5 |
| 拼接很多字符串很慢 | 循环里 `+` 创建大量对象 | `StringBuilder`，日志用参数化 | 3.2 |
| 程序偶发 `NullPointerException` | 包装类拆箱、三元表达式拆箱、集合返回 `null` | 先判空；集合返回空集合；开启 Helpful NPE | 2.6 / 9 |
| 遍历集合时删除元素报 `ConcurrentModificationException` | `for-each` 遍历中直接修改结构 | `removeIf` 或 `Iterator.remove` | 8.3 |
| `Arrays.asList` 报 `UnsupportedOperationException` | 返回定长列表，和原数组共享数据 | 需要可变列表就 `new ArrayList<>(Arrays.asList(...))` | 8.2 |
| 不可变列表里放不进 `null` | `List.of` / `copyOf` 不接受 `null` | 改用允许 `null` 的可变实现或过滤空值 | 8.2 |
| `hashCode` 不同导致 Map 查不到 | 重写 `equals` 没重写 `hashCode`，或放入 Map 后修改了参与哈希的字段 | `equals`/`hashCode` 成对重写；key 使用不可变字段 | 6.3 |
| 重载方法选错或 Lambda 无法推断 | 重载解析看静态类型，Lambda 依赖目标类型 | 命名区分或显式转型/声明函数式接口变量 | 5.2 / 10.1 |
| `ClassCastException` | 强转前未检查实际类型 | 使用 `instanceof` 模式匹配 | 5.3 |
| 资源没关闭或关闭异常覆盖主异常 | 手写多个 `finally` | try-with-resources，保留 suppressed 异常 | 9.4 |
| `switch` 漏掉分支或穿透 | 传统 `switch` 缺 `break`、没有穷尽 | 用 `switch` 表达式 + 箭头/密封类型穷尽检查 | 5.4 |
| Stream 执行两次报错 | Stream 只能消费一次 | 每次使用从数据源重新创建 | 10.2 |
| 并行流把线程池打满 | 公共 `ForkJoinPool` 执行阻塞 IO | 普通流或独立的 `ExecutorService` | 10.5 / 14.4 |
| `SimpleDateFormat` 返回乱日期 | 格式化器不是线程安全的 | 使用 `DateTimeFormatter` | 11.2 / 11.3 |
| 跨时区时间差 8 小时 | 用 `LocalDateTime` 存绝对时刻或依赖默认时区 | 存 `Instant`/UTC，展示时指定 `ZoneId` | 11.2 |
| 读文件乱码 | 平台默认字符集和写入端不一致 | 两端显式 `UTF-8` | 3.5 / 12.2 |
| 反序列化外部数据出事故 | 原生反序列化信任外部字节 | 用 JSON/Protobuf，限制可反序列化类型 | 12.3 |
| 线程池里拿到上个请求的数据 | `ThreadLocal` 未清理 | `finally` 中 `remove()`，或使用 `ScopedValue` | 14.3 |
| `CompletableFuture` 不报错但没结果 | 异常被包装在 future 中，没有处理 | `handle`/`exceptionally` 或最终 `join` 检查 | 14.4 |

### 16.2 自测题

::: quiz 为什么 `Integer a = 127, b = 127; a == b` 是 `true`，而 `128` 时是 `false`？
`Integer.valueOf` 对 `-128` 到 `127` 使用了缓存，两个变量指向同一个对象；超出范围每次创建新对象。包装类比较一律用 `equals`，或者先拆箱成基本类型再比。
:::

::: quiz 重写了 `equals` 但没重写 `hashCode`，放进 `HashSet` 会发生什么？
`HashSet` 先按 `hashCode` 找桶再按 `equals` 比较。两个“相等”的对象哈希值不同会落到不同桶，集合里可能出现两个相等的元素，`Map.get` 也可能取不到已放入的值。参与 `equals` 的字段必须参与 `hashCode`。
:::

::: quiz `String a = "abc"; String b = new String("abc"); a == b` 和 `a.equals(b)` 分别是什么？
`a == b` 是 `false`：字面量在字符串常量池，`new` 创建了新对象；`a.equals(b)` 是 `true`，比较的是字符内容。字符串比较永远不要使用 `==`。
:::

::: quiz 方法重载和重写分别在什么时候决定调用哪个方法？
重载在编译期按静态类型和参数列表选择最匹配的方法；重写在运行期按实际对象类型动态分派。字段和静态方法不参与动态分派。
:::

::: quiz 抽象类和接口应该怎么选？
需要复用实例字段、构造器或模板方法实现时用抽象类；需要定义能力契约、让一个类实现多个行为时用接口。优先面向接口设计，具体实现通过组合注入。
:::

::: quiz `List<? extends Number>` 能 `add(1)` 吗？`List<? super Integer>` 能读取成 `Integer` 吗？
不能。`extends` 只能安全读取为 `Number`，写入受限（除了 `null`）；`super Integer` 可以写入 `Integer`，但读取只能得到 `Object`。记住 PECS：Producer Extends，Consumer Super。
:::

::: quiz 为什么不能写 `new T[10]` 或 `instanceof List<String>`？
泛型在运行前会经历类型擦除，类型参数在 JVM 中通常不存在，因此不能创建泛型数组、不能按具体泛型实参做 `instanceof`；需要运行时类型时传入 `Class<T>` 或工厂对象。
:::

::: quiz 受检异常和非受检异常的区别是什么？
受检异常是 `Exception` 中除去 `RuntimeException` 及其子类的部分，编译器强制捕获或用 `throws` 声明；`RuntimeException` 及其子类和 `Error` 是非受检的。业务异常通常继承 `RuntimeException`，外部 IO 等仍可用受检异常或包装后抛出。
:::

::: quiz try-with-resources 里，主逻辑和 `close()` 都抛出异常，最后会看到什么？
主异常会被抛出，`close()` 抛出的异常作为 suppressed 异常附加在主异常上，不会被覆盖。资源按声明的逆序关闭，只有初始化成功的资源会被关闭。
:::

::: quiz Stream 的中间操作会不会立即执行？Stream 能重复使用吗？
不会。`filter`、`map` 等中间操作是惰性的，只有终止操作触发执行；一个 Stream 只能消费一次，再次操作会抛 `IllegalStateException`。
:::

::: quiz `Collectors.toMap` 什么时候会抛异常？
默认遇到重复 key 会抛 `IllegalStateException`，value 为 `null` 也会抛 NPE；需要重复 key 时传合并函数，避免 null value。
:::

::: quiz `BigDecimal` 的 `equals` 和 `compareTo` 有什么区别？
`equals` 同时比较数值和 scale，`2.0` 与 `2.00` 不相等；`compareTo` 只比较数值大小，返回 `0`。比较金额是否相等通常用 `compareTo(...) == 0`。
:::

::: quiz 为什么金额不能用 `double`，用 `BigDecimal` 又为什么要避开 `new BigDecimal(0.1)`？
二进制浮点无法精确表示大多数十进制小数，`0.1 + 0.2` 会得到 `0.30000000000000004`；`new BigDecimal(0.1)` 会把二进制近似值原样带入，应该用字符串或 `BigDecimal.valueOf(0.1)`。
:::

::: quiz `SimpleDateFormat` 有什么并发问题？替代方案是什么？
`SimpleDateFormat` 不是线程安全的，多个线程共享会得到错乱日期；使用不可变的 `DateTimeFormatter`，并且时区、Locale、解析格式显式指定。
:::

::: quiz 为什么跨时区业务应该存 `Instant` 或 UTC，而不是 `LocalDateTime`？
`Instant` 表示明确的绝对时间点；`LocalDateTime` 只有墙上时间，没有时区，不同时区可能对应不同时刻。展示时再按用户 `ZoneId` 转换成 `ZonedDateTime`。
:::

::: quiz 为什么在线程池里使用 `ThreadLocal` 一定要 `remove()`？
线程池复用线程，不清理会让下一次请求读取到上一个请求的数据；`ThreadLocalMap` 的 key 是弱引用、value 是强引用，线程存活时 value 还可能无法回收造成泄漏。finally 中 remove，或使用 Java 25 的 ScopedValue。
:::

::: quiz `CompletableFuture.join()` 和 `get()` 有什么区别？
`join()` 抛非受检的 `CompletionException`，适合 Lambda 内使用；`get()` 抛受检的 `InterruptedException` 和 `ExecutionException`，可以被中断并需要显式处理。二者都需要处理任务异常，否则异常会留在 future 里。
:::

::: quiz `record` 和普通类相比有哪些限制？
`record` 隐式继承 `Record`，不能继承其他类，不能声明额外实例字段，组件是 final 的，自动生成访问器、构造器、`equals`/`hashCode`/`toString`。组件是数组时 `equals` 仍按引用比较，需要自己重写。
:::

::: quiz Java 21 的模式匹配 `switch` 相比传统 `switch` 多了什么能力？
支持类型模式、记录模式、守卫条件和 `null` 分支，箭头语法不穿透，对密封类型可以检查分支穷尽性；普通类型仍需要 `default` 或覆盖所有可能情况。
:::
