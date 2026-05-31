import { Router } from "express";
import bcrypt from "bcryptjs";
import pool from "../../db/pool.js";
import { signToken } from "../../middlewares/auth.js";
import { buildUserPrefix } from "../../utils/prefix.js";

const router = Router();

router.post(["/user/login", "/auth/login", "/auth/login-user"], async (req, res, next) => {
    try {
        const { account, username, password } = req.body || {};
        const loginAccount = account || username;
        if (!loginAccount || !password) {
            return res.status(400).json({ message: "账号和密码必填" });
        }

        const isEmail = String(loginAccount).includes("@");
        const [rows] = isEmail
            ? await pool.query(
                `
                    SELECT u.*, rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                           am.module_title AS author_module_title,
                           ab.board_name AS author_board_name
                      FROM users u
                      LEFT JOIN role_prefixes rp ON rp.role = u.role
                      LEFT JOIN (
                          SELECT m2.admin_id, MIN(m2.title) AS module_title
                            FROM modules m2
                           GROUP BY m2.admin_id
                      ) am ON am.admin_id = u.id
                      LEFT JOIN (
                          SELECT b2.admin_id, MIN(b2.name) AS board_name
                            FROM boards b2
                           GROUP BY b2.admin_id
                      ) ab ON ab.admin_id = u.id
                     WHERE u.email = ?
                     LIMIT 1
                `,
                [loginAccount]
            )
            : await pool.query(
                `
                    SELECT u.*, rp.label AS role_prefix_label, rp.bg_color AS role_prefix_bg, rp.text_color AS role_prefix_text,
                           am.module_title AS author_module_title,
                           ab.board_name AS author_board_name
                      FROM users u
                      LEFT JOIN role_prefixes rp ON rp.role = u.role
                      LEFT JOIN (
                          SELECT m2.admin_id, MIN(m2.title) AS module_title
                            FROM modules m2
                           GROUP BY m2.admin_id
                      ) am ON am.admin_id = u.id
                      LEFT JOIN (
                          SELECT b2.admin_id, MIN(b2.name) AS board_name
                            FROM boards b2
                           GROUP BY b2.admin_id
                      ) ab ON ab.admin_id = u.id
                     WHERE u.nickname = ? OR u.id = ?
                     LIMIT 1
                `,
                [loginAccount, loginAccount]
            );
        const user = rows[0];

        if (!user) {
            return res.status(401).json({ message: isEmail ? "邮箱不存在" : "账号不存在" });
        }

        // 使用bcrypt验证密码
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({ message: "密码错误" });
        }

        const token = signToken({
            id: user.id,
            role: user.role,
            name: user.nickname,
            email: user.email
        });
        return res.json({
            token,
            user: {
                id: user.id,
                nickname: user.nickname,
                email: user.email,
                role: user.role,
                prefix: buildUserPrefix({
                    role: user.role,
                    rolePrefixLabel: user.role_prefix_label,
                    rolePrefixBgColor: user.role_prefix_bg,
                    rolePrefixTextColor: user.role_prefix_text,
                    boardName: user.role === "sub_moderator" ? user.author_board_name : user.author_module_title
                }),
                avatarUrl: user.avatar_url || "img/head/default_head.png",
                gender: user.gender,
                region: user.region,
                bio: user.bio,
                birthDate: user.birth_date,
                education: {
                    school: user.education_school,
                    major: user.education_major,
                    level: user.education_level,
                    enrollDate: user.education_enroll_date
                }
            }
        });
    } catch (error) {
        next(error);
    }
});

export default router;
