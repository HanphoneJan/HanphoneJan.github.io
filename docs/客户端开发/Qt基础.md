---
title: Qt 基础
sidebar_position: 1
description: Qt 的安装器镜像、组件选择、CMake 最小工程与信号槽，以及 C++ 与 Python 两种绑定的取舍。
---

## 下载与安装

官方在线安装器在[这里](https://www.qt.io/download-qt-installer)，国内直接跑会很慢，加镜像：

```bash
# Windows（PowerShell / CMD）
.\qt-online-installer-windows-x64.exe --mirror https://mirrors.ustc.edu.cn/qtproject/

# Linux
./qt-online-installer-linux-x64.run --mirror https://mirrors.ustc.edu.cn/qtproject/
```

也可以用清华镜像站的归档：<https://mirrors.tuna.tsinghua.edu.cn/qt/official_releases/online_installers/>

## 组件怎么勾

| 用途 | 需要勾的 |
|---|---|
| 桌面 C++ 开发 | Qt 6.x 下的 `MSVC 2019 64-bit` 或 `MinGW 64-bit` |
| 只要 Qt Creator | `Developer and Designer Tools` → Qt Creator |
| Python 绑定 | 装完 Qt 后 `pip install PySide6`，不需要在安装器里勾 |

**别全勾**。一个 Qt 版本 + 一个编译器就够，几十 GB 的组件装完也用不上。

## Visual Studio 环境

在 VS 里写 Qt 需要两样东西：MSVC 编译器，和把 Qt 接进 VS 的扩展。

- **工作负载**：装 VS 2022 时勾「使用 C++ 的桌面开发」，MSVC 编译器和 Windows SDK 都在里面。Qt 的 `msvc2019_64` 套件是用 VS 2019 工具链编的，VS 2022 里补装「MSVC v142 - VS 2019 C++ 生成工具」才对得上；只装 v143 多数时候也能编，偶尔在链接期报运行库不匹配。
- **扩展**：`扩展 → 管理扩展`，搜 `Qt Visual Studio Tools` 装上，重启 VS，菜单栏会多出 `扩展 → Qt VS Tools`。
- **绑定版本**：`扩展 → Qt VS Tools → Qt Versions` → `Add new Qt version`，Path 指到 `C:\Qt\6.7.2\msvc2019_64\bin\qmake.exe`。一定是 `msvc` 那个目录，指到 `mingw` 下的 qmake 会编不过。新建工程后在 `项目属性 → Qt Project Settings` 的 `Qt Installation` 里确认选的是这一项。
- 新建项目对话框里找不到 Qt 模板，通常是扩展没装或者版本没绑，跟 Qt 本身装没装好无关。

## C++ 还是 Python

- **C++**：能和现有 C++ 代码直接链接，发布时不用带解释器，桌面端和嵌入式都用它。
- **Python（PySide6 / PyQt6）**：写起来快，适合工具和原型；打包体积大，需要额外处理解释器和依赖。
- **PySide6 是 Qt 官方绑定**（LGPL，商用友好），PyQt6 是第三方（GPL 或商业授权），新项目优先 PySide6。

## 最小工程（CMake）

```cmake
cmake_minimum_required(VERSION 3.16)
project(hello LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_AUTOMOC ON)          # 有 Q_OBJECT 就必须开
find_package(Qt6 REQUIRED COMPONENTS Widgets)

add_executable(hello main.cpp)
target_link_libraries(hello PRIVATE Qt6::Widgets)
```

```cpp
#include <QApplication>
#include <QPushButton>

int main(int argc, char *argv[]) {
    QApplication app(argc, argv);
    QPushButton button("点我");
    QObject::connect(&button, &QPushButton::clicked,
                     [] { qDebug("clicked"); });
    button.show();
    return app.exec();
}
```

```bash
cmake -B build -DCMAKE_PREFIX_PATH=/path/to/Qt/6.x/gcc_64
cmake --build build
```

## 信号与槽

Qt 的核心机制：一个对象发出信号，另一个对象的槽函数被调用。

```cpp
QObject::connect(sender, &Sender::valueChanged,
                 receiver, &Receiver::updateValue);
```

- 用**函数指针**写法（`&Class::signal`），别用字符串宏 `SIGNAL()` —— 编译期就能查出拼错
- 跨线程连接默认是队列连接，槽会在接收者所在线程执行
- `Q_OBJECT` 宏 + CMake 的 `AUTOMOC`，缺一个都会在链接期报 vtable 错误

## Qt Creator 基本使用

- 左侧竖排图标是工作模式：欢迎 / 编辑 / 设计 / 调试 / 项目 / 分析 / 帮助。左下角四个按钮依次是「构建套件与构建类型」「运行 `Ctrl+R`」「调试 `F5`」「构建 `Ctrl+B`」，后三个都要先打开工程才可用。
- 新建：`文件 → 新建文件或项目`（`Ctrl+N`）→ `Application (Qt)` → `Qt Widgets Application` → 名称与路径（路径不要有中文和空格）→ Kit Selection 勾构建套件 → 基类选 `QWidget` / `QMainWindow` / `QDialog` → 项目管理保持 `<None>` → 完成。构建系统（CMake / qmake）在这一步定，建完不再改。
- **构建套件（Kit）**在 `工具 → 选项 → 构建和运行 → 构建套件`。一个 Kit = 编译器 + 调试器 + Qt 版本 + CMake/qmake，四样缺一就带黄色感叹号，构建直接失败。自动检测不到时手动加：Qt 版本页指定 `qmake.exe`，编译器页指定 `cl.exe` / `g++.exe`，调试器页指定 `cdb.exe` / `gdb.exe`。
- **Designer**：双击项目里的 `.ui` 就进设计模式（Qt Designer 被做成了插件），拖控件后在右侧属性编辑器改 `geometry`、`text`；预览走 `工具 → Form Editor → 预览`，连信号槽走 `工具 → Form Editor → 编辑信号/槽`（`F4`）。构建时 `uic` 把 `.ui` 生成 `ui_xxx.h`，代码里 `ui->setupUi(this)` 之后才能用 `ui->控件名`。
- **调试**：点行号左边灰条或按 `F9` 下断点，`F5` 启动调试，`F10` 步过 / `F11` 步入 / `Shift+F11` 步出，`调试 → 视图` 里开「局部变量」「表达式求值器」。断点不生效先看左下角是不是 Release —— Release 的优化会把行号和变量抹掉。
- 左下角第一个按钮里切 `Debug` / `Release` / `Profile`，`Profile` 是带部分优化、仍可调试的中间档。
