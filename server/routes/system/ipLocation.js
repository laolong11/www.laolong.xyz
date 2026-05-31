import { Router } from "express";
import https from "https";

const router = Router();

function fetchIpCn(ip) {
    return new Promise((resolve, reject) => {
        // const url = `https://ip.cn/api/index?ip=${encodeURIComponent(ip || "")}`;
   
        const url =  `https://opendata.baidu.com/api.php?query=[${encodeURIComponent(ip || "")}]&co=&resource_id=6006&oe=utf8`;
        https.get(url, (response) => {
            let raw = "";
            response.on("data", (chunk) => {
                raw += chunk;
            });
            response.on("end", () => {
                try {
                    resolve(JSON.parse(raw));
                } catch (error) {
                    reject(error);
                }
            });
        }).on("error", reject);
    });
}

router.get("/ip-location", async (req, res) => {
    const forwarded = req.headers["x-forwarded-for"];
    // return req.headers['x-forwarded-for'] ||
	// req.ip ||
	// req.connection.remoteAddress ||
	// req.socket.remoteAddress ||
	// req.connection.socket.remoteAddress ||
	// '';

    

    const forwardedIp = Array.isArray(forwarded)
        ? forwarded[0]
        : forwarded
            ? forwarded.split(",")[0].trim()
            : "";
    let ip = req.query.ip || forwardedIp || req.socket.remoteAddress || "";
 
    // https://opendata.baidu.com/api.php?query=[ip%E5%9C%B0%E5%9D%80%E4%B8%B2]&co=&resource_id=6006&oe=utf8
    if (ip.startsWith("::ffff:")) {
        ip = ip.slice(7);
    }

    try {
        const data = await fetchIpCn(ip);
        res.json({
            ip: data.ip || ip,
            country: data.country || "",
            province: data.province || "",
            city: data.city || "",
            isp: data.isp || ""
        });
    } catch (error) {
        res.status(502).json({ message: "ip.cn request failed" });
    }
});

export default router;
